import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildResolvers } from '../../src/resolvers.mjs';
import { samplePdf } from '../../src/services/sample.mjs';
import { checkProof } from '../../src/services/supplier-answer.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { context } from '../helpers/world.mjs';

const close = (actual, expected, eps = 0.01) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

async function world(options) {
  const w = context(options);
  await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  return { ...w, api };
}

test('the sample PDF is a real PDF that says it is a sample', () => {
  const pdf = samplePdf(['SAMPLE DOCUMENT - NOT A REAL VERIFICATION REPORT', 'line (two)']);
  assert.equal(pdf.subarray(0, 8).toString(), '%PDF-1.4');
  assert.match(pdf.toString('latin1'), /NOT A REAL VERIFICATION REPORT/);
  assert.match(pdf.toString('latin1'), /line \\\(two\\\)/);
  assert.equal(checkProof({ name: 'x.pdf', data: pdf.toString('base64') }).value.contentType, 'application/pdf');
  // the cross-reference table points at the real object positions
  const text = pdf.toString('latin1');
  const start = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.equal(text.slice(start, start + 4), 'xref');
});

test('the sample exporter loads through the real services and tells a complete story', async () => {
  const { api, fake } = await world();
  const loaded = await api.loadSample();
  assert.equal(loaded.ok, true, loaded.error?.message);
  const boot = (await api.bootstrap()).value;
  assert.equal(boot.sampleLoaded, true);
  assert.equal(boot.suppliers.length, 2);
  assert.equal(boot.products.length, 2);
  assert.equal(boot.requests.length, 2);
  assert.ok(boot.suppliers.every((s) => /\(sample\)/.test(s.name)));
  assert.equal(fake.state.attachments.length, 1);
  assert.match(fake.state.attachments[0].filename, /^SAMPLE verification report\.pdf$/);

  const first = boot.requests.find((r) => /Nordbolt/.test(r.request.buyerName));
  assert.deepEqual(first.progress, { total: 4, done: 2, waiting: 1, open: 1 });
  // Own factory: (30 x 40.4 x 77.4 + 8 x 43 x 74.1) / 1000 = 119.2992 t CO2 over 1000 t
  const detail = (await api.getRequest({ id: first.request.id })).value;
  close(detail.result.declarable.process.see, 0.1192992, 1e-6);
  // Nothing verified yet, so both mills are on the default value today...
  close(detail.result.declarable.costPerTonneEur, (0.1192992 + 1.05 * 4.697 - (0.975 * 0.038 + 1.05 * 1.3299)) * 82.32);
  // ...and accepting Mill A's verified figure is the biggest calculated saving.
  const verify = detail.result.actions.find((a) => a.type === 'verify_supplier');
  // Mill A already sent a report, so the action is the exporter's own check, not another request.
  assert.equal(verify.title, "Check and accept Mill A, scrap-based (sample)'s figure");
  assert.equal(verify.awaitingAcceptance, true);
  assert.equal(detail.result.actions[0].id, verify.id);
  close(verify.savingPerTonneEur, 0.6 * ((4.697 - 1.3299) - (0.25 - 0.06435)) * 82.32);
  const mill = detail.tasks.find((t) => t.status === 'submitted');
  const accepted = await api.reviewSupplierAnswer({ requestId: first.request.id, taskId: mill.id, decision: 'accept', submittedAt: mill.data.submittedAt });
  assert.equal(accepted.ok, true);
  close(detail.result.declarable.costPerTonneEur - accepted.value.result.declarable.costPerTonneEur, verify.savingPerTonneEur);

  const second = boot.requests.find((r) => /Baltic/.test(r.request.buyerName));
  assert.equal(second.summary.ready, false);
  close(second.summary.defaultCostEur, 355.959912 * 40);

  assert.equal((await api.loadSample()).error.code, 'sample_exists');
  const removed = await api.removeSample();
  assert.equal(removed.ok, true);
  const after = (await api.bootstrap()).value;
  assert.equal(after.suppliers.length + after.products.length + after.requests.length, 0);
  assert.equal(after.sampleLoaded, false);
});

test('access: viewers cannot change anything, and only admins load or remove the sample', async () => {
  const viewer = await world({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, CREATE_ISSUES: false } });
  const boot = await viewer.api.bootstrap();
  assert.deepEqual([boot.value.access.view, boot.value.access.edit, boot.value.access.admin], [true, false, false]);
  for (const name of ['saveSupplier', 'saveProduct', 'createRequest', 'saveOwnData', 'reviewSupplierAnswer', 'newSupplierLink', 'createActionTask', 'deleteProduct', 'deleteSupplier']) {
    assert.equal((await viewer.api[name]({})).error.code, 'forbidden', name);
  }
  for (const name of ['loadSample', 'removeSample', 'removeRequest', 'saveSettings']) {
    assert.equal((await viewer.api[name]({ projectKey: 'CD' })).error.code, 'forbidden', name);
  }
  const editor = await world({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false } });
  assert.equal((await editor.api.saveSupplier({ name: 'Mill', country: 'India' })).ok, true);
  assert.equal((await editor.api.loadSample()).error.code, 'forbidden');

  const outsider = await world({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, CREATE_ISSUES: false, BROWSE_PROJECTS: false } });
  const hidden = await outsider.api.bootstrap();
  assert.equal(hidden.value.settings, null);
  assert.equal(hidden.value.requests.length, 0);
  assert.equal((await outsider.api.getRequest({ id: 'req_000000000000' })).error.code, 'forbidden');
  assert.equal((await outsider.api.issuePanel({}, { extension: { issue: { id: '20101' } } })).error.code, 'forbidden');
});

test('before set-up only an administrator can choose the project', async () => {
  const w = context({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false } });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  const boot = await api.bootstrap();
  assert.equal(boot.value.access.setup, false);
  // A project administrator who is not a site administrator cannot do the first set-up either.
  const projectAdmin = context({ permissions: { ADMINISTER: false } });
  const projectAdminApi = buildResolvers({ store: projectAdmin.ctx.store, jira: projectAdmin.ctx.jira, formUrl: projectAdmin.ctx.formUrl, now: projectAdmin.ctx.now });
  assert.equal((await projectAdminApi.bootstrap()).value.access.setup, false);
  assert.equal((await projectAdminApi.saveSettings({ companyName: 'X', country: 'India', projectKey: 'CD', year: 2026 })).error.code, 'forbidden');
  assert.equal((await api.saveSettings({ companyName: 'X', country: 'India', projectKey: 'CD', year: 2026 })).error.code, 'forbidden');
  const admin = context();
  const adminApi = buildResolvers({ store: admin.ctx.store, jira: admin.ctx.jira, formUrl: admin.ctx.formUrl, now: admin.ctx.now });
  assert.equal((await adminApi.bootstrap()).value.projects.length, 2);
  assert.equal((await adminApi.saveSettings({ companyName: 'X', country: 'India', projectKey: 'CD', year: 2026 })).ok, true);
});
