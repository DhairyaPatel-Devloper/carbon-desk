// A small stand-in for Jira's REST API, at the transport level, so the real client code is tested.

export function fakeJiraTransport(options = {}) {
  const state = {
    issues: [],
    comments: [],
    attachments: [],
    calls: [],
    failNext: null, // { match: RegExp, status, data }
    subtasks: options.subtasks !== false,
    rejectFields: options.rejectFields || [],
    permissions: options.permissions || {},
  };
  let n = 100;

  const request = async (method, path, { json, body, headers } = {}) => {
    state.calls.push({ method, path });
    if (state.failNext && state.failNext.match.test(`${method} ${path}`)) {
      const f = state.failNext;
      if (!f.sticky) state.failNext = null;
      return { status: f.status, data: f.data || {} };
    }
    const url = new URL(path, 'https://example.invalid');
    const route = `${method} ${url.pathname}`;

    if (route === 'GET /rest/api/3/myself') return { status: 200, data: { accountId: 'acc-1', displayName: 'Asha Patel' } };
    if (route === 'GET /rest/api/3/mypermissions') {
      const keys = (url.searchParams.get('permissions') || '').split(',');
      const permissions = {};
      for (const key of keys) permissions[key] = { havePermission: state.permissions[key] !== false };
      return { status: 200, data: { permissions } };
    }
    if (route === 'GET /rest/api/3/project/search') {
      return { status: 200, data: { values: [{ id: '10000', key: 'CD', name: 'Carbon data' }, { id: '10001', key: 'OPS', name: 'Operations' }] } };
    }
    if (route === 'GET /rest/api/3/issuetype/project') {
      const types = [
        { id: '1', name: 'Epic', subtask: false, hierarchyLevel: 1 },
        { id: '2', name: 'Task', subtask: false, hierarchyLevel: 0 },
      ];
      if (state.subtasks) types.push({ id: '3', name: 'Subtask', subtask: true, hierarchyLevel: -1 });
      return { status: 200, data: types };
    }
    if (route === 'POST /rest/api/3/issue') {
      const fields = json.fields;
      const bad = state.rejectFields.filter((f) => fields[f] !== undefined);
      if (bad.length) {
        return { status: 400, data: { errorMessages: [], errors: Object.fromEntries(bad.map((f) => [f, `Field '${f}' cannot be set.`])) } };
      }
      n += 1;
      const issue = { id: String(20000 + n), key: `${fields.project.key}-${n}`, fields, status: 'new' };
      state.issues.push(issue);
      return { status: 201, data: { id: issue.id, key: issue.key } };
    }
    let m = /^\/rest\/api\/3\/issue\/([^/]+)\/comment$/.exec(url.pathname);
    if (m && method === 'POST') {
      state.comments.push({ issueKey: decodeURIComponent(m[1]), body: json.body });
      return { status: 201, data: { id: String(state.comments.length) } };
    }
    m = /^\/rest\/api\/3\/issue\/([^/]+)\/attachments$/.exec(url.pathname);
    if (m && method === 'POST') {
      const id = String(900 + state.attachments.length);
      const text = Buffer.from(body).toString('latin1');
      const filename = (/filename="([^"]*)"/.exec(text) || [])[1];
      state.attachments.push({ id, issueKey: decodeURIComponent(m[1]), filename, bytes: body.length, contentType: headers['Content-Type'], token: headers['X-Atlassian-Token'] });
      return { status: 200, data: [{ id, filename }] };
    }
    m = /^\/rest\/api\/3\/issue\/([^/]+)\/transitions$/.exec(url.pathname);
    if (m && method === 'GET') {
      return {
        status: 200,
        data: {
          transitions: [
            { id: '11', to: { name: 'To Do', statusCategory: { key: 'new' } } },
            { id: '21', to: { name: 'In Progress', statusCategory: { key: 'indeterminate' } } },
            { id: '31', to: { name: 'Done', statusCategory: { key: 'done' } } },
          ],
        },
      };
    }
    if (m && method === 'POST') {
      const issue = state.issues.find((x) => x.key === decodeURIComponent(m[1]));
      if (issue) issue.status = { 11: 'new', 21: 'indeterminate', 31: 'done' }[json.transition.id];
      return { status: 204, data: null };
    }
    m = /^\/rest\/api\/3\/issue\/([^/]+)$/.exec(url.pathname);
    if (m && method === 'GET') {
      const issue = state.issues.find((x) => x.key === decodeURIComponent(m[1]));
      if (!issue) return { status: 404, data: { errorMessages: ['Issue does not exist'] } };
      return { status: 200, data: { key: issue.key, fields: { summary: issue.fields.summary, status: { name: issue.status, statusCategory: { key: issue.status } } } } };
    }
    return { status: 404, data: { errorMessages: [`no fake route for ${route}`] } };
  };

  return { request, state };
}

// Collects all text from an ADF document, for assertions.
export function adfText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text;
  return (node.content || []).map(adfText).join(' ');
}
