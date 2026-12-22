// A self-test that runs inside Forge, against real storage and real Jira, so the deploy pipeline
// can prove the parts that unit tests cannot: storage queries, Jira calls made as the app,
// file attachments and the supplier link.
//
// It is closed unless all of these hold:
//   - the app runs in the DEVELOPMENT environment
//   - the SELFTEST_KEY variable is set (the pipeline sets a fresh random one for each run)
//   - the caller sends the same key in the x-selftest-key header
// It never touches the app's real data: everything it stores sits under the "selftest:" prefix
// and is deleted at the end.

import { readProof } from './services/proof-reader.mjs';
import { samplePdf } from './services/sample.mjs';
import { getAppContext, webTrigger } from '@forge/api';
import { makeJira } from './jira/client.mjs';
import { asAppTransport } from './jira/forge-transport.js';
import { hashToken, sameHash } from './services/ids.mjs';
import { saveProduct } from './services/products.mjs';
import { createRequest, getRequest, removeRequest, reviewSupplierAnswer, saveOwnData } from './services/requests.mjs';
import { saveSettings } from './services/settings.mjs';
import { saveSupplier } from './services/suppliers.mjs';
import { forgeStore } from './store/forge-store.js';

const PREFIX = 'selftest:';
const first = (value) => (Array.isArray(value) ? value[0] : value);

function prefixed(store) {
  return {
    get: (key) => store.get(PREFIX + key),
    set: (key, value) => store.set(PREFIX + key, value),
    del: (key) => store.del(PREFIX + key),
    list: async (prefix) => (await store.list(PREFIX + prefix)).map((row) => ({ key: row.key.slice(PREFIX.length), value: row.value })),
    claim: (key, value, ttlSeconds) => store.claim(PREFIX + key, value, ttlSeconds),
  };
}

function enabled() {
  const key = process.env.SELFTEST_KEY;
  if (!key || key.length < 32) return null;
  try {
    if (getAppContext().environmentType !== 'DEVELOPMENT') return null;
  } catch {
    return null;
  }
  return key;
}

function header(req, name) {
  const headers = req?.headers || {};
  const found = Object.keys(headers).find((k) => k.toLowerCase() === name);
  return found ? first(headers[found]) : undefined;
}

// The supplier form uses the self-test's storage only for a request that carries the key.
export function selfTestStore(req) {
  const key = enabled();
  if (!key || first(req?.queryParameters?.selftest) !== '1') return null;
  const given = header(req, 'x-selftest-key');
  if (!given || !sameHash(hashToken(given), hashToken(key))) return null;
  return prefixed(forgeStore);
}

const json = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': ['application/json'], 'Cache-Control': ['no-store'] }, body: JSON.stringify(body) });

export async function runSelfTest(req, { formKey }) {
  const key = enabled();
  const given = header(req, 'x-selftest-key');
  if (!key || !given || !sameHash(hashToken(given), hashToken(key))) {
    return { statusCode: 404, headers: { 'Content-Type': ['text/plain'] }, body: 'Not found' };
  }
  const store = prefixed(forgeStore);
  const checks = [];
  const check = (name, pass, detail) => checks.push({ name, ok: Boolean(pass), detail: detail === undefined ? undefined : String(detail).slice(0, 300) });
  const ctx = { store, jira: makeJira(asAppTransport()), user: { accountId: null, displayName: 'Carbon Desk self-test' }, now: () => new Date(), formUrl: () => webTrigger.getUrl(formKey) };
  const wipe = async () => {
    for (const row of await store.list('')) await store.del(row.key);
  };
  const step = first(req?.queryParameters?.step) || 'start';

  try {
    if (step === 'start') {
      await wipe();
      // Storage: write, read, list across more than one page, delete.
      for (let i = 0; i < 25; i += 1) await store.set(`probe:${String(i).padStart(2, '0')}`, { i });
      const listed = await store.list('probe:');
      check('storage: list returns all 25 keys across pages', listed.length === 25, listed.length);
      check('storage: values round-trip', (await store.get('probe:07'))?.i === 7);
      for (const row of listed) await store.del(row.key);
      const read = await readProof({ contentType: 'application/pdf', bytes: samplePdf(['Self-test', 'Embedded emissions: 0.31 t CO2e per tonne']) }, { answer: 'number', see: 0.31 });
      check('a PDF can be read inside Forge', read?.figure === true, JSON.stringify(read));
      check('storage: delete works', (await store.list('probe:')).length === 0);
      const version = getAppContext().appVersion;
      check('the deployed version can be read', /^\d+\.\d+/.test(String(version)), version);
      const claimedOnce = await forgeStore.claim(`${PREFIX}claim`, { n: 1 }, 60);
      const claimedTwice = await forgeStore.claim(`${PREFIX}claim`, { n: 2 }, 60);
      check('storage: a write-once key is created once and refused the second time', claimedOnce === true && claimedTwice === false, `${claimedOnce} ${claimedTwice}`);
      await forgeStore.del(`${PREFIX}claim`);

      const projects = await ctx.jira.projects();
      check('jira: the app can list projects', projects.ok && projects.value.length > 0, projects.ok ? projects.value.map((x) => x.key).join(',') : projects.error.message);
      if (!projects.ok || !projects.value.length) return json(200, { step, checks });
      const wanted = first(req?.queryParameters?.project);
      const project = projects.value.find((x) => x.key === wanted) || projects.value[0];

      const settings = await saveSettings(ctx, { companyName: 'Self-test Fasteners', country: 'India', projectKey: project.key, year: 2026, priceEur: 82.32 });
      check('settings saved', settings.ok, settings.ok ? project.key : settings.error.message);
      const mill = await saveSupplier(ctx, { name: 'Self-test Mill', country: 'India' });
      check('supplier saved', mill.ok, mill.error?.message);
      const product = await saveProduct(ctx, { name: 'Self-test bolts', cn: '7318 15 88', inputs: [{ name: 'Wire rod', source: 'supplier', supplierId: mill.value?.id, cn: '7213', tonnesPerTonne: 1.05 }] }, settings.value);
      check('product saved', product.ok, product.error?.message);
      const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
      const created = await createRequest(ctx, { buyerName: 'SELF-TEST (safe to delete)', quantityT: 100, year: 2026, dueDate: due, productId: product.value?.id });
      check('request created with Jira work items', created.ok && created.value.tasks.every((t) => t.issueKey), created.ok ? `${created.value.request.issueKey}; ${created.warnings.join(' | ')}` : created.error.message);
      if (!created.ok) return json(200, { step, checks });
      const id = created.value.request.id;
      const fuel = await saveOwnData(ctx, id, created.value.tasks.find((t) => t.kind === 'fuel').id, { fuels: [{ fuel: 'residual_fuel_oil', quantity: 38.375, unit: 't' }] });
      check('fuel saved, comment and status change accepted by Jira', fuel.ok && fuel.warnings.length === 0, fuel.ok ? fuel.warnings.join(' | ') : fuel.error.message);
      const made = await saveOwnData(ctx, id, created.value.tasks.find((t) => t.kind === 'production').id, { outputT: 1000 });
      check('production saved; number is 297.87 EUR per tonne', made.ok && Math.abs(made.value.result.declarable.costPerTonneEur - 297.87) < 0.01, made.ok ? made.value.result.declarable?.costPerTonneEur : made.error.message);
      const url = created.value.links[0]?.url || '';
      check('supplier link created', /^https:\/\/.+\?t=[A-Za-z0-9_-]{43}$/.test(url), url.replace(/\?t=.*/, '?t=...'));
      return json(200, { step, checks, requestId: id, formUrl: url });
    }

    if (step === 'finish') {
      const id = first(req?.queryParameters?.requestId);
      const loaded = await getRequest(ctx, id);
      check('request still readable', loaded.ok, loaded.error?.message);
      if (loaded.ok) {
        const task = loaded.value.tasks.find((t) => t.kind === 'supplier');
        check('supplier answer arrived through the public form', task.status === 'submitted' && task.data?.see === 0.25, `${task.status} ${task.data?.see}`);
        check('proof file attached to the Jira work item', (task.proofs || []).length === 1 && Boolean(task.proofs[0].attachmentId), JSON.stringify(task.proofs));
        const accepted = await reviewSupplierAnswer(ctx, id, task.id, { decision: 'accept', submittedAt: task.data?.submittedAt });
        check('accepted; number is 22.88 EUR per tonne', accepted.ok && Math.abs(accepted.value.result.declarable.costPerTonneEur - 22.88) < 0.01, accepted.ok ? `${accepted.value.result.declarable.costPerTonneEur}; ${accepted.warnings.join(' | ')}` : accepted.error.message);
        const removed = await removeRequest(ctx, id);
        check('request removed from storage', removed.ok, removed.error?.message);
      }
      await wipe();
      check('self-test storage is empty again', (await store.list('')).length === 0);
      return json(200, { step, checks });
    }
    return json(400, { step, checks: [{ name: 'unknown step', ok: false }] });
  } catch (err) {
    check('unexpected error', false, err?.stack || err);
    return json(200, { step, checks });
  }
}
