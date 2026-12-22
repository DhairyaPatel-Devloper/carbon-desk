// The Jira REST calls the app makes, written against a tiny transport so they can be tested.
//   request(method, path, { json, body, headers }) -> { status, data }
// The Forge transport (jira/forge-transport.js) runs them as the signed-in user or as the app.

import { randomBytes } from 'node:crypto';
import { fail, ok } from '../engine/result.mjs';

const enc = encodeURIComponent;

function problem(res, what) {
  const data = res.data || {};
  const parts = [];
  if (Array.isArray(data.errorMessages)) parts.push(...data.errorMessages);
  if (data.errors && typeof data.errors === 'object') parts.push(...Object.entries(data.errors).map(([k, v]) => `${k}: ${v}`));
  if (typeof data.message === 'string') parts.push(data.message);
  const detail = parts.join(' ').slice(0, 300);
  if (res.status === 401 || res.status === 403) {
    return fail('jira_forbidden', `Jira did not allow this (${what}). Check that you have permission in the project.`, { status: res.status, detail });
  }
  if (res.status === 404) return fail('jira_not_found', `Jira could not find it (${what}). It may have been deleted or moved.`, { status: 404, detail });
  if (res.status === 429) return fail('jira_busy', 'Jira is busy right now. Wait a minute and try again.', { status: 429 });
  return fail('jira_error', `Jira returned an error (${what})${detail ? `: ${detail}` : '.'}`, { status: res.status, detail, fields: data.errors ? Object.keys(data.errors) : [] });
}

// Statuses that share a category with the wanted one but mean something else.
const SIDE_STEP = /cancel|declin|reject|duplicate|won.?t|abandon|withdraw|pending|waiting|hold|block|escalat/i;

export function makeJira(request) {
  const call = async (method, path, options, what) => {
    let res;
    try {
      res = await request(method, path, options || {});
    } catch (err) {
      return fail('jira_unreachable', `Could not reach Jira (${what}). Try again.`, { detail: String(err?.message || err).slice(0, 200) });
    }
    if (res.status >= 200 && res.status < 300) return ok(res.data);
    return problem(res, what);
  };

  return {
    async myself() {
      const r = await call('GET', '/rest/api/3/myself', null, 'reading your profile');
      return r.ok ? ok({ accountId: r.value.accountId, displayName: r.value.displayName }) : r;
    },

    // Which of these permissions the caller has, optionally inside one project.
    // project: { id } (preferred: an id cannot be reused by another project) or { key }.
    async permissions(keys, project) {
      const scope = project?.id ? `&projectId=${enc(project.id)}` : project?.key ? `&projectKey=${enc(project.key)}` : '';
      const q = `permissions=${enc(keys.join(','))}${scope}`;
      const r = await call('GET', `/rest/api/3/mypermissions?${q}`, null, 'checking permissions');
      if (!r.ok) return r;
      const out = {};
      for (const key of keys) out[key] = r.value?.permissions?.[key]?.havePermission === true;
      return ok(out);
    },

    async projects() {
      const all = [];
      // Page through, so a project is not missing on a larger site.
      for (let startAt = 0; startAt < 500; startAt += 50) {
        const r = await call('GET', `/rest/api/3/project/search?maxResults=50&startAt=${startAt}&orderBy=name&action=create`, null, 'listing projects');
        if (!r.ok) return r;
        const page = r.value.values || [];
        all.push(...page.map((x) => ({ id: String(x.id), key: x.key, name: x.name })));
        if (r.value.isLast !== false || !page.length) break;
      }
      return ok(all);
    },

    async issueTypes(projectId) {
      const r = await call('GET', `/rest/api/3/issuetype/project?projectId=${enc(projectId)}`, null, 'reading work types');
      if (!r.ok) return r;
      return ok((r.value || []).map((x) => ({ id: String(x.id), name: x.name, untranslatedName: x.untranslatedName || x.name, subtask: x.subtask === true, level: x.hierarchyLevel ?? 0 })));
    },

    // Creates a work item. Fields the project does not allow on create (due date, labels) are
    // dropped and the call is repeated once, so an unusual project setup does not block the user.
    async createIssue({ projectKey, issueTypeId, summary, description, parentKey, dueDate, labels }) {
      const fields = {
        project: { key: projectKey },
        issuetype: { id: issueTypeId },
        summary: String(summary).slice(0, 250),
        description,
      };
      if (parentKey) fields.parent = { key: parentKey };
      if (dueDate) fields.duedate = dueDate;
      if (labels && labels.length) fields.labels = labels;
      let r = await call('POST', '/rest/api/3/issue', { json: { fields } }, 'creating a work item');
      const dropped = [];
      if (!r.ok && r.error.code === 'jira_error' && r.error.status === 400) {
        for (const optional of ['duedate', 'labels']) {
          if (fields[optional] !== undefined && (r.error.fields || []).includes(optional)) {
            delete fields[optional];
            dropped.push(optional);
          }
        }
        if (dropped.length) r = await call('POST', '/rest/api/3/issue', { json: { fields } }, 'creating a work item');
      }
      if (!r.ok) return r;
      return ok({ id: String(r.value.id), key: r.value.key, dropped });
    },

    async comment(issueKey, body) {
      const r = await call('POST', `/rest/api/3/issue/${enc(issueKey)}/comment`, { json: { body } }, 'adding a comment');
      return r.ok ? ok({ id: String(r.value.id) }) : r;
    },

    // Uploads one file to a work item. The multipart body is built by hand so it does not
    // depend on which fetch implementation the runtime uses.
    async attach(issueKey, { filename, contentType, bytes }) {
      const boundary = `----carbondesk${randomBytes(16).toString('hex')}`;
      const safeName = String(filename).replace(/[\r\n"\\]/g, '_');
      const head = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${safeName}"\r\nContent-Type: ${contentType}\r\n\r\n`,
        'utf8'
      );
      const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
      const body = Buffer.concat([head, Buffer.from(bytes), tail]);
      const r = await call(
        'POST',
        `/rest/api/3/issue/${enc(issueKey)}/attachments`,
        { body, headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}`, 'X-Atlassian-Token': 'no-check' } },
        'attaching a file'
      );
      if (!r.ok) return r;
      const first = Array.isArray(r.value) ? r.value[0] : null;
      return ok({ id: first ? String(first.id) : null, filename: first?.filename || safeName });
    },

    // Moves a work item to a status in the wanted category ('new', 'indeterminate' or 'done').
    // Service projects list several: "Cancel" is also a done status and "Pending" is also in progress,
    // so a plain one is taken first. { moved: false } means the workflow offers no such step from here.
    async moveTo(issueKey, category) {
      const list = await call('GET', `/rest/api/3/issue/${enc(issueKey)}/transitions`, null, 'reading the workflow');
      if (!list.ok) return list;
      const steps = (list.value.transitions || []).filter((x) => x.to?.statusCategory?.key === category);
      const target = steps.find((x) => !SIDE_STEP.test(`${x.name || ''} ${x.to?.name || ''}`)) || steps[0];
      if (!target) return ok({ moved: false });
      const r = await call('POST', `/rest/api/3/issue/${enc(issueKey)}/transitions`, { json: { transition: { id: target.id } } }, 'moving the work item');
      return r.ok ? ok({ moved: true, status: target.to?.name || null }) : r;
    },

    async issueStatus(issueKey) {
      const r = await call('GET', `/rest/api/3/issue/${enc(issueKey)}?fields=status,summary`, null, 'reading a work item');
      if (!r.ok) return r;
      return ok({ key: r.value.key, summary: r.value.fields?.summary, status: r.value.fields?.status?.name, category: r.value.fields?.status?.statusCategory?.key });
    },
  };
}
