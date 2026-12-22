// Every call the screens can make. This file does not import Forge: index.js hands it the store
// and a Jira client acting as the signed-in user, and the tests hand it stand-ins.

import { defaultRoute } from './engine/calculate.mjs';
import { benchmark, findGood, searchGoods } from './engine/catalogue.mjs';
import { FUELS, FUEL_UNITS, SOURCES } from './engine/constants.mjs';
import { fail, ok } from './engine/result.mjs';
import { accessFor, maySetUp } from './services/access.mjs';
import { INPUT_SOURCES, deleteProduct, listProducts, saveProduct } from './services/products.mjs';
import { PRESETS, quickStart } from './services/quick-start.mjs';
import { attachReport, downloadReport } from './services/report.mjs';
import { createActionTask, createRequest, forIssue, getRequest, listRequests, newSupplierLink, removeRequest, reopenSupplierTask, retryTaskIssue, reviewSupplierAnswer, saveOwnData } from './services/requests.mjs';
import { loadSample, removeSample } from './services/sample.mjs';
import { getSettings, saveSettings, settingsOptions } from './services/settings.mjs';
import { deleteSupplier, listSuppliers, saveSupplier } from './services/suppliers.mjs';

const DENIED = {
  view: 'You need access to the Jira project that holds the carbon work to see this.',
  edit: 'You need permission to create work in the Jira project to change this.',
  admin: 'Only an administrator of the Jira project (or of the site) can do this.',
};

// deps: { store, jira, formUrl, now?, version? }  ->  { name: async (payload, forgeContext) => result }
export function buildResolvers(deps) {
  const table = {};
  const base = (user) => ({ store: deps.store, jira: deps.jira, user, now: deps.now || (() => new Date()), formUrl: deps.formUrl });

  // Every screen call goes through here: check access, run, never throw.
  // named: also look up who is asking (changes always do). It is asked beside the access check, not after it.
  function define(name, level, run, { named = level === 'edit' || level === 'admin' } = {}) {
    table[name] = async (payload = {}, forgeContext = {}) => {
      try {
        const settings = await getSettings(deps.store);
        const [access, me] = await Promise.all([accessFor(deps.jira, settings), named ? deps.jira.myself() : null]);
        if (!access.ok) return access;
        if (level && !access.value[level]) return fail('forbidden', DENIED[level], {});
        const user = me?.ok ? me.value : { accountId: forgeContext?.accountId || null, displayName: null };
        return await run({ payload: payload && typeof payload === 'object' ? payload : {}, ctx: base(user), settings, access: access.value, forgeContext });
      } catch (err) {
        console.error(`resolver ${name} failed:`, err?.message || err);
        return fail('unexpected', 'Something went wrong on our side. Please try again.', {});
      }
    };
  }

  define('bootstrap', null, async ({ ctx, settings, access }) => {
    const out = {
      version: deps.version || null, // the deployed version, from Forge; unknown in a preview
      settings: access.view || access.setup ? settings : null,
      access,
      options: { ...settingsOptions(), fuels: FUELS.map((f) => ({ key: f.key, name: f.name })), units: FUEL_UNITS, inputSources: INPUT_SOURCES, presets: PRESETS },
      sources: SOURCES,
      projects: [],
      suppliers: [],
      products: [],
      requests: [],
      sampleLoaded: false,
    };
    // Nothing here depends on the rest, so it is all read at once: this is the wait before the first screen.
    const shown = settings && access.view;
    const [projects, suppliers, products, requests] = await Promise.all([
      access.setup ? ctx.jira.projects() : null,
      shown ? listSuppliers(ctx.store) : [],
      shown ? listProducts(ctx.store) : [],
      shown ? listRequests(ctx, settings) : null,
    ]);
    if (projects?.ok) out.projects = projects.value;
    else if (projects) out.projectsProblem = projects.error.message;
    out.suppliers = suppliers;
    out.products = products;
    out.requests = requests?.ok ? requests.value : [];
    out.sampleLoaded = suppliers.some((x) => x.sample) || out.requests.some((x) => x.request.sample);
    return ok(out);
  });

  define('saveSettings', null, async ({ payload, ctx, settings, access }) => {
    if (typeof payload.projectKey !== 'string' || !payload.projectKey.trim()) {
      return fail('required', 'Choose the Jira project for the carbon work.', { field: 'projectKey' });
    }
    // First set-up: a site administrator. Later: an administrator of the current project (or of the
    // site) who also administers the project being chosen. The check is made against that project.
    const allowed = await maySetUp(ctx.jira, payload.projectKey.trim());
    if (!allowed.ok) return allowed;
    const mayChoose = allowed.value.siteAdmin || allowed.value.projectAdmin;
    if (settings ? !(access.admin && mayChoose) : !allowed.value.siteAdmin) return fail('forbidden', settings ? DENIED.admin : 'Only an administrator of the Jira site can set Carbon Desk up.', {});
    const me = await ctx.jira.myself();
    return saveSettings({ ...ctx, user: me.ok ? me.value : ctx.user }, { ...payload, projectKey: payload.projectKey.trim() });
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
    // Goods made by melting or smelting need a production route this version does not ask for.
    if (benchmark(payload.cn, 'A', { year: settings.year }).error?.code === 'route_needed') {
      return ok({ good: good.value, default: base.value, makesMetal: true }, base.warnings);
    }
    return ok({ good: good.value, default: base.value }, base.warnings);
  });

  define('createRequest', 'edit', ({ payload, ctx }) => createRequest(ctx, payload));
  define('quickStart', 'edit', ({ payload, ctx, settings }) => quickStart(ctx, settings, payload));
  define('getRequest', 'view', ({ payload, ctx }) => getRequest(ctx, payload.id));
  define('saveOwnData', 'edit', ({ payload, ctx }) => saveOwnData(ctx, payload.requestId, payload.taskId, payload.data));
  define('reviewSupplierAnswer', 'edit', ({ payload, ctx }) => reviewSupplierAnswer(ctx, payload.requestId, payload.taskId, payload));
  define('reopenSupplierTask', 'edit', ({ payload, ctx }) => reopenSupplierTask(ctx, payload.requestId, payload.taskId));
  define('retryTaskIssue', 'edit', ({ payload, ctx }) => retryTaskIssue(ctx, payload.requestId, payload.taskId));
  define('newSupplierLink', 'edit', ({ payload, ctx }) => newSupplierLink(ctx, payload.requestId, payload.taskId));
  define('createActionTask', 'edit', ({ payload, ctx }) => createActionTask(ctx, payload.requestId, payload.actionId));
  define('attachReport', 'edit', ({ payload, ctx }) => attachReport(ctx, payload.requestId));
  define('downloadReport', 'view', ({ payload, ctx }) => downloadReport(ctx, payload.requestId), { named: true });
  define('loadSample', 'admin', ({ ctx }) => loadSample(ctx));
  define('removeSample', 'admin', ({ ctx }) => removeSample(ctx));
  define('removeRequest', 'admin', ({ payload, ctx }) => removeRequest(ctx, payload.id));

  // The panel on a Jira work item. The work item id comes from Jira's own context, not from the page.
  define('issuePanel', 'view', ({ ctx, forgeContext }) => forIssue(ctx, String(forgeContext?.extension?.issue?.id || '')));

  return table;
}
