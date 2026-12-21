// Who may do what. The app follows Jira's own permissions in the project that holds the work:
//   view   : can browse the project
//   edit   : can create work in the project (requests, data, reviews, products, suppliers)
//   admin  : administers the project or the Jira site (settings, sample data, removing requests)
// Before the first set-up there is no project yet: only a site administrator can set the app up.

import { ok } from '../engine/result.mjs';

const KEYS = ['ADMINISTER', 'BROWSE_PROJECTS', 'CREATE_ISSUES', 'ADMINISTER_PROJECTS'];

export async function accessFor(jira, settings) {
  let r = await jira.permissions(KEYS, settings ? { id: settings.projectId } : undefined);
  let projectGone = false;
  if (!r.ok && settings && (r.error.code === 'jira_not_found' || r.error.status === 400)) {
    // The project was deleted or hidden. Only a site administrator can repair the settings.
    projectGone = true;
    r = await jira.permissions(['ADMINISTER']);
  }
  if (!r.ok) return r;
  const p = r.value;
  const siteAdmin = p.ADMINISTER === true;
  if (!settings) {
    // Before the first set-up there is no project to ask about, so only a site administrator may start.
    return ok({ view: false, edit: false, admin: false, setup: siteAdmin, siteAdmin, projectGone: false });
  }
  if (projectGone) return ok({ view: siteAdmin, edit: false, admin: siteAdmin, setup: siteAdmin, siteAdmin, projectGone: true });
  const admin = siteAdmin || p.ADMINISTER_PROJECTS === true;
  return ok({
    view: p.BROWSE_PROJECTS === true || admin,
    edit: p.CREATE_ISSUES === true || admin,
    admin,
    setup: admin,
    siteAdmin,
    projectGone: false,
  });
}

// May this person point the app at this project? Site administrators, or administrators of that project.
export async function maySetUp(jira, projectKey) {
  const r = await jira.permissions(['ADMINISTER', 'ADMINISTER_PROJECTS'], { key: projectKey });
  if (!r.ok) return r;
  return ok({ siteAdmin: r.value.ADMINISTER === true, projectAdmin: r.value.ADMINISTER_PROJECTS === true });
}
