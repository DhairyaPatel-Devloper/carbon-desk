// Forge entry points. This file only wires Forge to the services; the logic lives in src/services
// and src/engine, which do not import Forge and are covered by the tests.

import { webTrigger } from '@forge/api';
import Resolver from '@forge/resolver';
import { defaultRoute } from './engine/calculate.mjs';
import { findGood, searchGoods } from './engine/catalogue.mjs';
import { FUELS, FUEL_UNITS, SOURCES } from './engine/constants.mjs';
import { fail, ok } from './engine/result.mjs';
import { asAppTransport, asUserTransport } from './jira/forge-transport.js';
import { makeJira } from './jira/client.mjs';
import { runSelfTest, selfTestStore } from './selftest.js';
import { accessFor, maySetUp } from './services/access.mjs';
import { INPUT_SOURCES, deleteProduct, listProducts, saveProduct } from './services/products.mjs';
import { createActionTask, createRequest, forIssue, getRequest, listRequests, newSupplierLink, removeRequest, reviewSupplierAnswer, saveOwnData } from './services/requests.mjs';
import { getSettings, saveSettings, settingsOptions } from './services/settings.mjs';
import { deleteSupplier, listSuppliers, saveSupplier } from './services/suppliers.mjs';
import { forgeStore } from './store/forge-store.js';
import { handleSupplierForm } from './supplier-form/handler.mjs';
import { APP_VERSION } from './version.mjs';

const FORM_KEY = 'supplier-form';
const DENIED = {
  view: 'You need access to the Jira project that holds the carbon work to see this.',
  edit: 'You need permission to create work in the Jira project to change this.',
  admin: 'Only an administrator of the Jira project (or of the site) can do this.',
};

function context(jira, user) {
  return { store: forgeStore, jira, user, now: () => new Date(), formUrl: () => webTrigger.getUrl(FORM_KEY) };
}

const resolver = new Resolver();

// Every screen call goes through here: build the context, check access, run, never throw.
function define(name, level, run) {
  resolver.define(name, async (req) => {
    try {
      const jira = makeJira(asUserTransport());
      const settings = await getSettings(forgeStore);
      const access = await accessFor(jira, settings);
      if (!access.ok) return access;
      if (level && !access.value[level]) return fail('forbidden', DENIED[level], {});
      let user = { accountId: req.context?.accountId || null, displayName: null };
      if (level === 'edit' || level === 'admin' || level === 'setup') {
        const me = await jira.myself();
        if (me.ok) user = me.value;
      }
      return await run({ payload: req.payload || {}, ctx: context(jira, user), settings, access: access.value, req });
    } catch (err) {
      console.error(`resolver ${name} failed:`, err?.message || err);
      return fail('unexpected', 'Something went wrong on our side. Please try again.', {});
    }
  });
}

define('bootstrap', null, async ({ ctx, settings, access }) => {
  const out = {
    version: APP_VERSION,
    settings: access.view || access.setup ? settings : null,
    access,
    options: { ...settingsOptions(), fuels: FUELS.map((f) => ({ key: f.key, name: f.name })), units: FUEL_UNITS, inputSources: INPUT_SOURCES },
    sources: SOURCES,
    projects: [],
    suppliers: [],
    products: [],
    requests: [],
  };
  if (access.setup) {
    const projects = await ctx.jira.projects();
    if (projects.ok) out.projects = projects.value;
  }
  if (settings && access.view) {
    out.suppliers = await listSuppliers(ctx.store);
    out.products = await listProducts(ctx.store);
    const requests = await listRequests(ctx);
    out.requests = requests.ok ? requests.value : [];
  }
  return ok(out);
});

define('saveSettings', null, async ({ payload, ctx, settings, access }) => {
  // The first set-up has no project yet, so the check is made against the project being chosen.
  const allowed = await maySetUp(ctx.jira, typeof payload.projectKey === 'string' ? payload.projectKey : undefined);
  if (!allowed.ok) return allowed;
  if (!allowed.value || (settings && !access.admin)) return fail('forbidden', DENIED.admin, {});
  const me = await ctx.jira.myself();
  return saveSettings({ ...ctx, user: me.ok ? me.value : ctx.user }, payload);
});

define('saveSupplier', 'edit', ({ payload, ctx }) => saveSupplier(ctx, payload));
define('deleteSupplier', 'edit', ({ payload, ctx }) => deleteSupplier(ctx, payload.id));
define('saveProduct', 'edit', ({ payload, ctx, settings }) => saveProduct(ctx, payload, settings));
define('deleteProduct', 'edit', ({ payload, ctx }) => deleteProduct(ctx, payload.id));

define('searchGoods', 'view', async ({ payload }) => ok(searchGoods(String(payload.query || '').slice(0, 80), 20)));

// What the EU assumes for a good from the exporter's country, shown while a product is being entered.
define('lookupGood', 'view', async ({ payload, settings }) => {
  const good = findGood(payload.cn);
  if (!good.ok) return good;
  const base = defaultRoute({ cn: payload.cn, country: settings.country, year: settings.year, priceEur: settings.priceEur ?? undefined });
  if (!base.ok) return base;
  return ok({ good: good.value, default: base.value }, base.warnings);
});

define('createRequest', 'edit', ({ payload, ctx }) => createRequest(ctx, payload));
define('getRequest', 'view', ({ payload, ctx }) => getRequest(ctx, payload.id));
define('saveOwnData', 'edit', ({ payload, ctx }) => saveOwnData(ctx, payload.requestId, payload.taskId, payload.data));
define('reviewSupplierAnswer', 'edit', ({ payload, ctx }) => reviewSupplierAnswer(ctx, payload.requestId, payload.taskId, payload));
define('newSupplierLink', 'edit', ({ payload, ctx }) => newSupplierLink(ctx, payload.requestId, payload.taskId));
define('createActionTask', 'edit', ({ payload, ctx }) => createActionTask(ctx, payload.requestId, payload.actionId));
define('removeRequest', 'admin', ({ payload, ctx }) => removeRequest(ctx, payload.id));

// The panel on a Jira work item. The work item id comes from Jira's own context, not from the page.
define('issuePanel', 'view', ({ ctx, req }) => forIssue(ctx, String(req.context?.extension?.issue?.id || '')));

export const handler = resolver.getDefinitions();

// The supplier's private link. No Jira user is involved, so Jira calls are made as the app.
export async function supplierForm(req) {
  try {
    const store = selfTestStore(req) || forgeStore;
    return await handleSupplierForm(req, { store, jira: makeJira(asAppTransport()), user: null, now: () => new Date(), formUrl: () => webTrigger.getUrl(FORM_KEY) });
  } catch (err) {
    console.error('supplier form failed:', err?.message || err);
    return { statusCode: 500, headers: { 'Content-Type': ['text/plain; charset=utf-8'], 'Cache-Control': ['no-store'] }, body: 'Something went wrong. Please try again in a minute.' };
  }
}

// A check of the real platform, used by the deploy pipeline in the development environment only.
export async function selfTest(req) {
  return runSelfTest(req, { formKey: FORM_KEY });
}
