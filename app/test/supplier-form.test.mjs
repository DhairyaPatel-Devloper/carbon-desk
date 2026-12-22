import { checkSupplierAnswer } from '../src/services/supplier-answer.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequest, getRequest } from '../src/services/requests.mjs';
import { handleSupplierForm } from '../src/supplier-form/handler.mjs';
import { esc } from '../src/supplier-form/page.mjs';
import { PDF, exporter, tokenOf } from './helpers/world.mjs';

const ANSWER = { answer: 'number', see: '0.25', period: '2026', installation: 'Mill A, Rajkot', country: 'India', route: 'E', verified: 'yes', verifierName: 'Bureau Example', contactName: 'Ravi', contact: '+91 98765 43210' };
const encode = (obj) => new URLSearchParams(obj).toString();

async function open() {
  const w = await exporter();
  const created = await createRequest(w.ctx, { buyerName: 'Nordbolt GmbH', quantityT: 100, year: 2026, dueDate: '2027-01-15', productId: w.product.id });
  const token = tokenOf(created.value.links[0].url);
  const get = (query = {}) => handleSupplierForm({ method: 'GET', queryParameters: { t: [token], ...query } }, w.ctx);
  const post = (form, query = {}) => handleSupplierForm({ method: 'POST', queryParameters: { t: [token], ...query }, body: encode(form) }, w.ctx);
  return { ...w, created: created.value, token, get, post };
}

test('a valid link shows the form with the right context and strict headers', async () => {
  const { get } = await open();
  const res = await get();
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Shree Fasteners needs the carbon figure for the Wire rod you supply \(CN 7213\), for 2026/);
  assert.match(res.body, /Please answer by 15 January 2027/);
  assert.match(res.body, /Carbon steel, scrap \/ electric arc furnace/);
  const csp = res.headers['Content-Security-Policy'][0];
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /script-src 'nonce-[A-Za-z0-9+/=]+'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(/script-src[^;]*unsafe-inline/.test(csp), false);
  assert.deepEqual(res.headers['Cache-Control'], ['no-store']);
  assert.deepEqual(res.headers['Referrer-Policy'], ['no-referrer']);
  assert.deepEqual(res.headers['X-Content-Type-Options'], ['nosniff']);
  const nonce = /nonce-([^']+)'/.exec(csp)[1];
  assert.equal(res.body.includes(`<script nonce="${nonce}">`), true);
  assert.equal((await get()).body.includes(nonce), false); // a new nonce every time
});

test('the form is English only, whatever the link asks for', async () => {
  const { get } = await open();
  const res = await get({ lang: ['hi'] });
  assert.match(res.body, /<html lang="en">/);
  assert.match(res.body, /Carbon data request/);
  assert.equal(res.body.includes('lang='.concat('hi')), false);
});

test('wrong links, other methods and missing tokens give nothing away', async () => {
  const { ctx, token } = await open();
  const wrong = await handleSupplierForm({ method: 'GET', queryParameters: { t: [`${token.slice(0, 42)}_`] } }, ctx);
  const none = await handleSupplierForm({ method: 'GET', queryParameters: {} }, ctx);
  assert.equal(wrong.statusCode, 404);
  assert.equal(none.statusCode, 404);
  assert.equal(wrong.body, none.body);
  assert.equal(wrong.body.includes('Shree'), false);
  assert.match(wrong.headers['Content-Security-Policy'][0], /script-src 'none'/);
  assert.equal((await handleSupplierForm({ method: 'DELETE', queryParameters: { t: [token] } }, ctx)).statusCode, 405);
  assert.equal((await handleSupplierForm(undefined, ctx)).statusCode, 404);
});

test('a posted answer is saved, attached to Jira and confirmed back to the supplier', async () => {
  const { post, get, ctx, created, fake } = await open();
  const res = await post({ ...ANSWER, proofName: 'report.pdf', proofData: PDF, note: 'Scrap based since 2024' });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Thank you\. Your answer has been sent\./);
  assert.match(res.body, /report\.pdf/);
  assert.equal(fake.state.attachments.length, 1);
  const now = (await getRequest(ctx, created.request.id)).value;
  const task = now.tasks.find((x) => x.kind === 'supplier');
  assert.equal(task.status, 'submitted');
  assert.equal(task.data.see, 0.25);
  // Opening the link again shows the earlier answer, ready to edit.
  const again = await get();
  assert.match(again.body, /value="0\.25"/);
  assert.match(again.body, /Already received: report\.pdf/);
});

test('a bad answer comes back with the message and what was typed, safely escaped', async () => {
  const { post, fake } = await open();
  const res = await post({ ...ANSWER, see: '12,5x', installation: '"><script>alert(1)</script>', verified: 'no' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Emissions per tonne must be a number/);
  assert.equal(res.body.includes('<script>alert(1)</script>'), false);
  assert.equal(res.body.includes('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(fake.state.comments.length, 0);
});

test('an oversized body is refused before it is parsed', async () => {
  const { ctx, token } = await open();
  const res = await handleSupplierForm({ method: 'POST', queryParameters: { t: [token] }, body: 'x'.repeat(6 * 1024 * 1024 + 1) }, ctx);
  assert.equal(res.statusCode, 413);
});

test('escaping covers the characters that matter in HTML', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;');
});

test('the first gap named is the first one on the form: the figure before the name', () => {
  const at = { cn: '7213', year: 2026, thisYear: 2026 };
  assert.equal(checkSupplierAnswer({ answer: 'number' }, at).error.field, 'see');
  assert.equal(checkSupplierAnswer({ answer: 'number', see: '0.3', period: '2026', installation: 'A', country: 'India', route: 'E', verified: 'no' }, at).error.field, 'contactName');
  assert.equal(checkSupplierAnswer({ answer: 'no_number' }, at).error.field, 'contactName');
});
