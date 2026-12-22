// Regression tests for the quality review (docs/REVIEW.md): the method, honest status, dead ends
// and partial failures it found.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { actualRoute, benchmark, defaultRoute, defaultValue } from '../../src/engine/index.mjs';
import { resolveCountry } from '../../src/agent/countries.mjs';
import { ANOTHER_COUNTRY } from '../../src/engine/catalogue.mjs';
import { toNumber } from '../../src/engine/result.mjs';
import { saveSupplier } from '../../src/services/suppliers.mjs';
import { buildReport } from '../../src/services/report.mjs';
import { saveProduct } from '../../src/services/products.mjs';
import { createRequest, getRequest, loadRequest, newSupplierLink, reopenSupplierTask, retryTaskIssue, reviewSupplierAnswer, saveOwnData, submitSupplierAnswer } from '../../src/services/requests.mjs';
import { computeResult } from '../../src/services/results.mjs';
import { getSettings, saveSettings } from '../../src/services/settings.mjs';
import { answerYears } from '../../src/services/supplier-answer.mjs';
import { handleSupplierForm } from '../../src/supplier-form/handler.mjs';
import { PDF, exporter, tokenOf } from '../helpers/world.mjs';

const close = (actual, expected, eps = 0.01) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);
const ORDER = { buyerName: 'Nordbolt GmbH', quantityT: 100, year: 2026, dueDate: '2027-01-15' };
const ANSWER = { answer: 'number', see: '0.25', period: '2026', installation: 'Mill A, Rajkot', country: 'India', route: 'E', verified: 'yes', verifierName: 'Bureau Example', contactName: 'Ravi', contact: '+91 98765 43210' };
const FUEL = { fuels: [{ fuel: 'residual_fuel_oil', quantity: 38.375, unit: 't' }] };

async function started(options) {
  const w = await exporter(options);
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(created.ok, true, created.error?.message);
  const id = created.value.request.id;
  const task = (kind) => created.value.tasks.find((x) => x.kind === kind);
  const now = async () => (await getRequest(w.ctx, id)).value;
  return { ...w, created: created.value, id, task, now, token: tokenOf(created.value.links[0].url) };
}

test('B1: a number counts today only when the factory\'s own data is verified; defaults for inputs are allowed', async () => {
  const w = await started();
  await saveOwnData(w.ctx, w.id, w.task('fuel').id, FUEL);
  let view = (await saveOwnData(w.ctx, w.id, w.task('production').id, { outputT: 1000 })).value;
  assert.equal(view.result.countsToday, false);
  assert.equal(view.summary.verified, false);
  assert.match(view.result.warnings.join(' '), /your own fuel and production figures are not verified/);

  // Ticking "verified" needs the verifier and the report named; then the claim is on record in Jira.
  assert.equal((await saveOwnData(w.ctx, w.id, w.task('fuel').id, { ...FUEL, verified: true })).error.field, 'verifierName');
  view = (await saveOwnData(w.ctx, w.id, w.task('fuel').id, { ...FUEL, verified: true, verifierName: 'Bureau Example', reportRef: 'VR-2026-014' })).value;
  assert.match(JSON.stringify(w.fake.state.comments.at(-1).body), /states that these figures were verified by Bureau Example \(report: VR-2026-014\).*Carbon Desk has not checked it/);
  // Own data verified, the supplier still on the EU default: that mix can be declared.
  assert.equal(view.result.countsToday, true);
  assert.equal(view.result.declarable.fullyActual, false);
  close(view.result.declarable.costPerTonneEur, 297.87);
});

test('B1: the data sheet says exactly what its status is', async () => {
  const w = await started();
  await saveOwnData(w.ctx, w.id, w.task('fuel').id, FUEL);
  await saveOwnData(w.ctx, w.id, w.task('production').id, { outputT: 1000 });
  const settings = await getSettings(w.ctx.store);
  const sheet = async () => {
    const loaded = await loadRequest(w.ctx.store, w.id);
    return buildReport({ settings, ...loaded, result: computeResult(settings, loaded.request, loaded.tasks), now: w.ctx.now() });
  };
  assert.match((await sheet()).status, /^ESTIMATE - NOT VERIFIED\. The producer's own data is not verified/);
  await saveOwnData(w.ctx, w.id, w.task('fuel').id, { ...FUEL, verified: true, verifierName: 'Bureau Example', reportRef: 'VR-1' });
  assert.match((await sheet()).status, /^ACTUAL VALUES - stated as verified by the producer.*Carbon Desk has not checked the verification reports\.$/);
});

test('B2: a precursor from a known country with no row of its own uses "other countries"; Annex IV is for an unknown origin', () => {
  const albania = defaultValue('Albania', '7213', 'precursor').value;
  assert.equal(albania.source, 'other_countries');
  assert.equal(albania.total, 3.996);
  const unknown = defaultValue(undefined, '7213', 'precursor').value;
  assert.equal(unknown.source, 'annex_iv');
  assert.equal(unknown.total, 8.23);
  assert.equal(defaultValue('India', '7213', 'precursor').value.total, 4.27);
  // The calculation says so when a fall-back was used.
  const r = actualRoute({ cn: '7318 15 88', year: 2026, process: { directEmissionsT: 120, outputT: 1000 }, inputs: [{ name: 'Wire rod', cn: '7213', country: 'Albania', tonnesPerTonne: 1.05, kind: 'default' }] });
  assert.match(r.warnings.join(' '), /"other countries and territories" was used/);
});

test('B3: a scrap-level figure with the blast-furnace route is flagged, not quietly priced at zero', async () => {
  const input = { cn: '7318 15 88', year: 2026, process: { directEmissionsT: 120, outputT: 1000 }, inputs: [{ name: 'Mill B', cn: '7213', country: 'India', tonnesPerTonne: 1.05, kind: 'verified', see: 0.3, route: 'C' }] };
  const wrong = actualRoute(input);
  assert.equal(wrong.value.costPerTonneEur, 0);
  assert.match(wrong.warnings.join(' '), /0\.3 t CO2e per tonne is very low for the route "Carbon steel, blast furnace/);
  const right = actualRoute({ ...input, inputs: [{ ...input.inputs[0], route: 'E' }] });
  assert.ok(right.value.costPerTonneEur > 20);
  assert.equal(right.warnings.some((x) => /very low/.test(x)), false);
  // The reviewer sees the same flag on the supplier's answer and in the Jira comment.
  const w = await started();
  const sent = await submitSupplierAnswer(w.ctx, w.token, { ...ANSWER, route: 'C' }, { name: 'r.pdf', data: PDF });
  assert.match(sent.value.task.data.lowForRoute, /very low for the route/);
  assert.match(JSON.stringify(w.fake.state.comments.at(-1).body), /Check the production route with the supplier/);
});

test('B5 and B8: a figure may cover 2026 up to the request year, never a year that has not started', async () => {
  assert.deepEqual(answerYears(2026, 2026), [2026]);
  assert.deepEqual(answerYears(2027, 2026), [2026]);
  assert.deepEqual(answerYears(2028, 2029), [2028, 2027, 2026]);
  const w = await started();
  assert.equal((await submitSupplierAnswer(w.ctx, w.token, { ...ANSWER, period: '2025' }, { name: 'r.pdf', data: PDF })).error.code, 'too_small');
  // A request for next year: the form offers this year, selected, and accepts it.
  const next = await createRequest(w.ctx, { ...ORDER, year: 2027, productId: w.product.id });
  const token = tokenOf(next.value.links[0].url);
  const page = await handleSupplierForm({ method: 'GET', queryParameters: { t: [token] } }, w.ctx);
  assert.match(page.body, /<option value="2026" selected>2026<\/option><\/select>/);
  assert.equal(page.body.includes('<option value="2027"'), false);
  const sent = await submitSupplierAnswer(w.ctx, token, ANSWER, { name: 'r.pdf', data: PDF });
  assert.equal(sent.ok, true, sent.error?.message);
  assert.match(sent.warnings.join(' '), /covers 2026, but the request is for 2027/);
});

test('B7: an accepted estimate can be opened again for the verifier\'s report', async () => {
  const w = await started();
  await submitSupplierAnswer(w.ctx, w.token, { ...ANSWER, verified: 'no' }, null);
  const supplier = async () => (await w.now()).tasks.find((x) => x.kind === 'supplier');
  await reviewSupplierAnswer(w.ctx, w.id, w.task('supplier').id, { decision: 'accept', submittedAt: (await supplier()).data.submittedAt });
  assert.equal((await newSupplierLink(w.ctx, w.id, w.task('supplier').id)).error.code, 'closed');
  const reopened = await reopenSupplierTask(w.ctx, w.id, w.task('supplier').id);
  assert.equal(reopened.ok, true);
  assert.equal((await supplier()).status, 'open');
  const link = await newSupplierLink(w.ctx, w.id, w.task('supplier').id);
  assert.equal((await submitSupplierAnswer(w.ctx, tokenOf(link.value.url), ANSWER, { name: 'report.pdf', data: PDF })).ok, true);
  await reviewSupplierAnswer(w.ctx, w.id, w.task('supplier').id, { decision: 'accept', submittedAt: (await supplier()).data.submittedAt });
  assert.equal((await supplier()).counts, 'verified');
  // A verified figure is not reopened by accident.
  assert.equal((await reopenSupplierTask(w.ctx, w.id, w.task('supplier').id)).error.code, 'already_verified');
});

test('B13: if storage is not working, nothing is created in Jira, so a retry makes no duplicate', async () => {
  const w = await exporter();
  const set = w.ctx.store.set;
  w.ctx.store.set = async (key, value) => {
    if (key.startsWith('request:')) throw new Error('storage down');
    return set(key, value);
  };
  await assert.rejects(createRequest(w.ctx, { ...ORDER, productId: w.product.id }), /storage down/);
  assert.equal(w.fake.state.issues.length, 0);
  w.ctx.store.set = set;
  assert.equal((await createRequest(w.ctx, { ...ORDER, productId: w.product.id })).ok, true);
  assert.equal(w.fake.state.issues.length, 4);
});

test('B15: when the sub-task type is refused the main type is used; a missing task can be created later; files still find a home', async () => {
  const w = await exporter();
  // Jira refuses sub-tasks in this project (a required extra field, say).
  const createIssue = w.ctx.jira.createIssue;
  let refuseAll = false;
  w.ctx.jira.createIssue = async (args) => {
    if (args.parentKey || refuseAll) return { ok: false, error: { code: 'jira_error', status: 400, message: 'Jira returned an error (creating a work item): customfield_10050: Team is required.' } };
    return createIssue(args);
  };
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(created.ok, true);
  assert.equal(created.warnings.length, 0);
  assert.ok(created.value.tasks.every((x) => x.issueKey));
  assert.match(w.fake.state.issues[1].fields.summary, /^CD-\d+: Fuel burned/);

  // Now Jira refuses every task: the request is kept, with warnings, and each task can be retried.
  refuseAll = true;
  const second = await createRequest(w.ctx, { ...ORDER, buyerName: 'Second GmbH', productId: w.product.id });
  refuseAll = false;
  assert.equal(second.error?.code, 'jira_error'); // the request's own work item was refused: nothing kept
  let n = 0;
  w.ctx.jira.createIssue = async (args) => {
    n += 1;
    return n === 1 ? createIssue(args) : { ok: false, error: { code: 'jira_error', status: 400, message: 'Team is required.' } };
  };
  const third = await createRequest(w.ctx, { ...ORDER, buyerName: 'Third GmbH', productId: w.product.id });
  assert.equal(third.ok, true);
  assert.equal(third.warnings.length, 3);
  const supplier = third.value.tasks.find((x) => x.kind === 'supplier');
  assert.equal(supplier.issueKey, null);
  // The supplier's file goes on the request's own work item instead of being refused.
  const sent = await submitSupplierAnswer(w.ctx, tokenOf(third.value.links[0].url), ANSWER, { name: 'report.pdf', data: PDF });
  assert.equal(sent.ok, true, sent.error?.message);
  assert.equal(w.fake.state.attachments.at(-1).issueKey, third.value.request.issueKey);
  // Later the project is fixed and the task is created from the screen.
  w.ctx.jira.createIssue = createIssue;
  const retried = await retryTaskIssue(w.ctx, third.value.request.id, supplier.id);
  assert.equal(retried.ok, true);
  assert.match(retried.value.tasks.find((x) => x.id === supplier.id).issueKey, /^CD-\d+$/);
});

test('B25: a later change of price or country in Settings does not rewrite an existing request', async () => {
  const w = await started();
  const before = (await w.now()).result.default.costEur;
  await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'China', projectKey: 'CD', year: 2026, priceEur: 150 });
  close((await w.now()).result.default.costEur, before);
  const fresh = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(fresh.value.result.default.priceEur, 150);
});

test('B11 and B22: a national code gets the EU codes to pick from; goods this version does not cover say so', async () => {
  const w = await exporter();
  const indian = benchmark('7318 15 00', 'B', { year: 2026 });
  assert.equal(indian.error.code, 'no_benchmark');
  assert.match(indian.error.message, /is not an EU code\. The first six digits match/);
  assert.ok(indian.error.options.some((o) => o.cn === '7318 15 88'));
  const saved = await saveProduct(w.ctx, { name: 'Bolts', cn: '7318 15 00', inputs: [{ name: 'Wire rod', source: 'supplier', supplierId: w.mill.id, cn: '7213', tonnesPerTonne: 1.05 }] }, w.settings);
  assert.ok(saved.error.options.length > 3);
  const billets = await saveProduct(w.ctx, { name: 'Billets', cn: '7207 11 14', inputs: [{ name: 'Scrap', source: 'scrap', tonnesPerTonne: 1.1 }] }, w.settings);
  assert.equal(billets.ok, true, billets.error?.message);
  assert.equal(billets.value.actualSupported, false);
  const hydrogen = await saveProduct(w.ctx, { name: 'Hydrogen', cn: '2804 10 00', inputs: [] }, w.settings);
  assert.equal(hydrogen.ok, true, hydrogen.error?.message);
  assert.equal(hydrogen.value.actualSupported, false);
  // A code typed with 8 digits that the tables list with 10 is found.
  assert.equal(defaultRoute({ cn: '2507 00 80', country: 'India', year: 2026 }).ok, true);
});

test('B20: names in another script are not printed as question marks in the data sheet', { skip: (() => { try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); return false; } catch { return true; } })() }, async () => {
  const w = await started();
  const settings = { ...(await getSettings(w.ctx.store)), companyName: 'શ્રી ફાસ્ટનર્સ' };
  const loaded = await loadRequest(w.ctx.store, w.id);
  const report = buildReport({ settings, ...loaded, result: computeResult(settings, loaded.request, loaded.tasks), now: w.ctx.now() });
  const file = join(mkdtempSync(join(tmpdir(), 'cd-pdf-')), 'r.pdf');
  writeFileSync(file, report.pdf);
  const text = execFileSync('pdftotext', ['-layout', file, '-']).toString();
  assert.match(text, /\(name in another script: see the Jira work item\), India/);
  assert.equal(text.includes('????'), false);
  assert.match(text, /Working paper\. Not the operator's emissions report and not a verification report\./);
});

test('red team 2: a verification does not survive a change of the tonnes', async () => {
  const w = await started();
  const proof = { ...FUEL, verified: true, verifierName: 'Bureau Example', reportRef: 'VR-1' };
  await saveOwnData(w.ctx, w.id, w.task('production').id, { outputT: 1000 });
  assert.equal((await saveOwnData(w.ctx, w.id, w.task('fuel').id, proof)).value.result.countsToday, true);
  const changed = await saveOwnData(w.ctx, w.id, w.task('production').id, { outputT: 1000000 });
  assert.equal(changed.value.result.countsToday, false);
  assert.match(changed.warnings.join(' '), /verification was given for 1000 t/);
  assert.equal((await saveOwnData(w.ctx, w.id, w.task('fuel').id, proof)).value.result.countsToday, true);
});

test('red team 2: verified before the tonnes are entered covers the first figure only', async () => {
  const w = await started();
  await saveOwnData(w.ctx, w.id, w.task('fuel').id, { ...FUEL, verified: true, verifierName: 'Bureau Example', reportRef: 'VR-1' });
  assert.equal((await saveOwnData(w.ctx, w.id, w.task('production').id, { outputT: 1000 })).value.result.countsToday, true);
  assert.equal((await saveOwnData(w.ctx, w.id, w.task('production').id, { outputT: 2000 })).value.result.countsToday, false);
});

test('red team 2: a failed task write keeps the list of tasks', async () => {
  const w = await exporter();
  const set = w.ctx.store.set;
  let failures = 2;
  w.ctx.store.set = async (key, value) => {
    if (key.startsWith('task:') && value.kind === 'production' && failures-- > 0) throw new Error('storage down');
    return set(key, value);
  };
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  assert.equal(created.ok, true);
  assert.match(created.warnings.join(' '), /could not be saved/);
  const loaded = await loadRequest(w.ctx.store, created.value.request.id);
  assert.equal(loaded.request.taskIds.length, 3);
});

test('red team 2: opening an accepted estimate again closes the old link', async () => {
  const w = await started();
  const supplier = w.task('supplier');
  await submitSupplierAnswer(w.ctx, w.token, { ...ANSWER, verified: 'no' });
  const data = (await w.now()).tasks.find((x) => x.id === supplier.id).data;
  await reviewSupplierAnswer(w.ctx, w.id, supplier.id, { decision: 'accept', submittedAt: data.submittedAt });
  assert.equal((await reopenSupplierTask(w.ctx, w.id, supplier.id)).ok, true);
  assert.equal((await submitSupplierAnswer(w.ctx, w.token, ANSWER)).error.code, 'link_invalid');
  assert.equal((await newSupplierLink(w.ctx, w.id, supplier.id)).ok, true);
});

test('quality 2: number formats that could be misread are refused', () => {
  assert.equal(toNumber('1.000,5'), null);
  assert.equal(toNumber('1.234,56'), null);
  assert.equal(toNumber('1,234.5'), 1234.5);
  assert.equal(toNumber('0,85'), 0.85);
});

test('quality 2: a decimal comma in kilograms per litre is kept', async () => {
  const w = await started();
  const saved = await saveOwnData(w.ctx, w.id, w.task('fuel').id, { fuels: [{ fuel: 'diesel', quantity: 1000, unit: 'L', kgPerUnit: '0,85' }] });
  assert.equal(saved.ok, true, saved.error?.message);
  assert.equal(saved.value.tasks.find((x) => x.kind === 'fuel').data.fuels[0].kgPerUnit, 0.85);
});

test('quality 2: a cement product saves with the empty material row the screen sends', async () => {
  const w = await exporter();
  const saved = await saveProduct(w.ctx, { name: 'Cement', cn: '2523 29 00', inputs: [{ name: '', source: 'supplier', supplierId: '', cn: '', tonnesPerTonne: '' }] }, await getSettings(w.ctx.store));
  assert.equal(saved.ok, true, saved.error?.message);
  assert.equal(saved.value.actualSupported, false);
});

test('quality 2: a new request uses the supplier country on file now', async () => {
  const w = await exporter();
  await saveSupplier(w.ctx, { ...w.mill, country: 'China', name: 'Mill renamed' });
  const created = await createRequest(w.ctx, { ...ORDER, productId: w.product.id });
  const input = created.value.request.product.inputs.find((x) => x.supplierId === w.mill.id);
  assert.equal(input.country, 'China');
  assert.equal(input.supplierName, 'Mill renamed');
});

test('quality 2: country names as people type them, and a country the tables do not list', () => {
  assert.equal(resolveCountry('turkey').name, 'Türkiye');
  assert.equal(resolveCountry('Vietnam').name, 'Viet Nam');
  assert.equal(resolveCountry('china').name, 'China');
  assert.equal(resolveCountry('Germany').notCharged, true);
  assert.equal(defaultValue(ANOTHER_COUNTRY, '7213', 'precursor').value.source, 'other_countries');
});
