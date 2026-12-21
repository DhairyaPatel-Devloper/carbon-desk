// Who may do what. The app follows Jira's own permissions in the project that holds the work:
//   view   : can browse the project
//   edit   : can create work in the project (requests, data, reviews, products, suppliers)
//   admin  : administers the project or the Jira site (settings, sample data, removing requests)
// Before the first set-up there is no project yet, so only set-up is possible.

import { ok } from '../engine/result.mjs';

const KEYS = ['ADMINISTER', 'BROWSE_PROJECTS', 'CREATE_ISSUES', 'ADMINISTER_PROJECTS'];

export async function accessFor(jira, settings) {
  let r = await jira.permissions(KEYS, settings?.projectKey);
  let projectGone = false;
  if (!r.ok && settings && r.error.code === 'jira_not_found') {
    // The project was deleted or hidden. Only a site administrator can repair the settings.
    projectGone = true;
    r = await jira.permissions(['ADMINISTER']);
  }
  if (!r.ok) return r;
  const p = r.value;
  const siteAdmin = p.ADMINISTER === true;
  if (!settings) {
    return ok({ view: false, edit: false, admin: false, setup: siteAdmin || p.ADMINISTER_PROJECTS === true, siteAdmin, projectGone: false });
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

// May this person point the app at this project? Site admins, or admins of that project.
export async function maySetUp(jira, projectKey) {
  const r = await jira.permissions(['ADMINISTER', 'ADMINISTER_PROJECTS'], projectKey);
  if (!r.ok) return r;
  return ok(r.value.ADMINISTER === true || r.value.ADMINISTER_PROJECTS === true);
}
