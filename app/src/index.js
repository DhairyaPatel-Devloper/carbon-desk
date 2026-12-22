// Forge entry points. This file only wires Forge to the services; the logic lives in src/services
// and src/engine, which do not import Forge and are covered by the tests.

import { getAppContext, webTrigger } from '@forge/api';
import Resolver from '@forge/resolver';
import { buildTools } from './agent/tools.mjs';
import { makeJira } from './jira/client.mjs';
import { asAppTransport, asUserTransport } from './jira/forge-transport.js';
import { buildResolvers } from './resolvers.mjs';
import { runSelfTest, selfTestStore } from './selftest.js';
import { runReminders } from './services/reminders.mjs';
import { forgeStore } from './store/forge-store.js';
import { handleSupplierForm } from './supplier-form/handler.mjs';

const FORM_KEY = 'supplier-form';
const formUrl = () => webTrigger.getUrl(FORM_KEY);

// The version Atlassian gave this deployment, so the number on screen is true in every environment.
const deployedVersion = () => {
  try {
    return getAppContext().appVersion || null;
  } catch {
    return null;
  }
};

// The screens: each call runs as the signed-in user, so Jira's own permissions apply.
const resolver = new Resolver();
const names = Object.keys(buildResolvers({ store: forgeStore, jira: null, formUrl }));
for (const name of names) {
  resolver.define(name, (req) => buildResolvers({ store: forgeStore, jira: makeJira(asUserTransport()), formUrl, version: deployedVersion() })[name](req.payload, req.context));
}

export const handler = resolver.getDefinitions();

// The supplier's private link. No Jira user is involved, so Jira calls are made as the app.
export async function supplierForm(req) {
  try {
    const store = selfTestStore(req) || forgeStore;
    return await handleSupplierForm(req, { store, jira: makeJira(asAppTransport()), user: null, now: () => new Date(), formUrl });
  } catch (err) {
    console.error('supplier form failed:', err?.message || err);
    return { statusCode: 500, headers: { 'Content-Type': ['text/plain; charset=utf-8'], 'Cache-Control': ['no-store'] }, body: 'Something went wrong. Please try again in a minute.' };
  }
}

// A check of the real platform, used by the deploy pipeline in the development environment only.
export async function selfTest(req) {
  return runSelfTest(req, { formKey: FORM_KEY });
}

// Once a day: remind people on the Jira tasks that are still open as the due date comes close.
export async function dailyReminder() {
  try {
    const result = await runReminders({ store: forgeStore, jira: makeJira(asAppTransport()), now: () => new Date() });
    console.log('daily reminder:', JSON.stringify(result.value));
  } catch (err) {
    console.error('daily reminder failed:', err?.message || err);
  }
}

// The Rovo agent's actions, which are also the MCP tools. They run as the person who is asking,
// so they see and do only what that person may in Jira.
const tools = () => buildTools({ store: forgeStore, jira: makeJira(asUserTransport()), formUrl });
const tool = (name) => async (payload) => {
  try {
    return await tools()[name](payload || {});
  } catch (err) {
    console.error(`agent tool ${name} failed:`, err?.message || err);
    return { ok: false, message: 'Carbon Desk could not answer that just now. Please try again.' };
  }
};

export const agentListRequests = tool('listRequests');
export const agentExplainRequest = tool('explainRequest');
export const agentEuDefault = tool('euDefault');
export const agentWhatIf = tool('whatIfSupplierFigure');
export const agentCreateTask = tool('createTaskForAction');
export const agentAddSupplier = tool('addSupplier');
