import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildResolvers } from '../../src/resolvers.mjs';
import { makePdf, wrapText } from '../../src/services/pdf.mjs';
import { attachReport, defaultShare } from '../../src/services/report.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { context } from '../helpers/world.mjs';

const hasPdftotext = (() => {
  try {
    execFileSync('pdftotext', ['-v'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
const pdfText = (bytes) => {
  const file = join(mkdtempSync(join(tmpdir(), 'cd-pdf-')), 'r.pdf');
  writeFileSync(file, bytes);
  return execFileSync('pdftotext', ['-layout', file, '-']).toString();
};

async function sample() {
  const w = context();
  await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  await api.loadSample();
  const boot = (await api.bootstrap()).value;
  return { ...w, api, first: boot.requests.find((r) => /Nordbolt/.test(r.request.buyerName)), second: boot.requests.find((r) => /Baltic/.test(r.request.buyerName)) };
}

test('text wraps at word boundaries and breaks words that are too long', () => {
  assert.deepEqual(wrapText('one two three four', 9), ['one two', 'three', 'four']);
  assert.deepEqual(wrapText('abcdefghij kl', 4), ['abcd', 'efgh', 'ij', 'kl']);
  assert.deepEqual(wrapText('a\nb', 10), ['a', 'b']);
});

test('the PDF writer makes a well-formed file with page numbers and safe text', () => {
  const pdf = makePdf({ footer: 'Footer (x)' });
  for (let i = 0; i < 120; i += 1) pdf.text(`Line ${i} with (brackets) and \\ backslash and unicode \u20ac \u0aa8`);
  const bytes = pdf.build();
  const text = bytes.toString('latin1');
  assert.equal(text.slice(0, 8), '%PDF-1.4');
  assert.match(text, /%%EOF\n$/);
  const start = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.equal(text.slice(start, start + 4), 'xref');
  const count = Number(/\/Count (\d+)/.exec(text)[1]);
  assert.ok(count >= 3);
  assert.match(text, new RegExp(`Page ${count} of ${count}`));
  // every object offset in the cross-reference table points at "N 0 obj"
  const offsets = [...text.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offsets.forEach((offset, i) => assert.equal(text.slice(offset, offset + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
  if (hasPdftotext) assert.match(pdfText(bytes), /Line 119 with \(brackets\) and \\ backslash and unicode \? \?/);
});

test('the buyer sheet states its status honestly and carries the numbers and the proof trail', { skip: !hasPdftotext }, async () => {
  const { ctx, fake, api, first } = await sample();
  const estimate = await attachReport(ctx, first.request.id);
  assert.equal(estimate.ok, true, estimate.error?.message);
  assert.match(estimate.value.status, /^ESTIMATE - NOT VERIFIED/);
  const [, pdf, csv] = fake.state.attachments; // [sample proof, report pdf, report csv]
  assert.equal(pdf.issueKey, first.request.issueKey);
  assert.match(pdf.filename, /^CBAM data sheet CD-\d+ 2026-12-21\.pdf$/);
  assert.match(csv.contentType, /multipart/);
  assert.equal((await api.getRequest({ id: first.request.id })).value.request.reports.length, 1);
});

test('the sheet content: default case, own process, precursors, proof and limits', { skip: !hasPdftotext }, async () => {
  const { ctx, api, first, second } = await sample();
  const { buildReport } = await import('../../src/services/report.mjs');
  const { loadRequest } = await import('../../src/services/requests.mjs');
  const { computeResult } = await import('../../src/services/results.mjs');
  const { getSettings } = await import('../../src/services/settings.mjs');
  const settings = await getSettings(ctx.store);

  // Accept Mill A's figure, then build: one input verified, one on the default value.
  const detail = (await api.getRequest({ id: first.request.id })).value;
  const waiting = detail.tasks.find((t) => t.status === 'submitted');
  await api.reviewSupplierAnswer({ requestId: first.request.id, taskId: waiting.id, decision: 'accept', submittedAt: waiting.data.submittedAt });
  const loaded = await loadRequest(ctx.store, first.request.id);
  const result = computeResult(settings, loaded.request, loaded.tasks);
  const report = buildReport({ settings, ...loaded, result, now: ctx.now(), preparedBy: 'Asha Patel' });
  const text = pdfText(report.pdf);
  for (const expected of [
    /CBAM emissions data sheet/,
    /ESTIMATE - NOT VERIFIED/,
    /Shree Fasteners, India/,
    /Nordbolt GmbH \(sample\)/,
    /7318 15 88/,
    /Summary_4_goods/,
    /Share of emissions by default value/,
    /No data: EU default value\s+6\.292\s+1\.3299\s+4\.9621\s+EUR 408\.48\s+EUR 40,848/,
    /Residual fuel oil \(furnace oil\)\s+30 t\s+40\.4\s+77\.4\s+93\.809/,
    /Mill A, scrap-based\s/,
    /verified value from the/,
    /no supplier data, so the EU/,
    /SAMPLE/,
    /report\.pdf/,
    /Status \(Carbon Desk\)\s+As stated by the supplier/,
    /Verified figure,/,
    /accepted by Asha Patel\./,
    /says it is\s+verified/,
    /No answer\. EU default/,
    /not a verification report/,
    /Page 1 of \d/,
  ]) {
    assert.match(text, expected);
  }
  // 0.45 t of Mill B on the default (4.27 x 1.1) out of the total
  const share = defaultShare(result.declarable);
  assert.ok(Math.abs(share - (0.45 * 4.697) / result.declarable.see) < 1e-6);
  assert.match(report.csv, /^Production process from which the products arise,CN Code,CN Name,Product name,SEE \(direct\) t CO2e\/unit,/);
  assert.equal(report.csv.trim().split('\r\n').length, 2);

  // A request with nothing collected yet gives a default-value sheet, clearly labelled.
  const empty = await loadRequest(ctx.store, second.request.id);
  const emptyReport = buildReport({ settings, ...empty, result: computeResult(settings, empty.request, empty.tasks), now: ctx.now() });
  assert.match(emptyReport.status, /^EU DEFAULT VALUE/);
  assert.match(pdfText(emptyReport.pdf), /Share of emissions by default value\s+100%/);
});

test('CSV cells cannot start a spreadsheet formula', async () => {
  const { ctx, first } = await sample();
  const { buildReport } = await import('../../src/services/report.mjs');
  const { loadRequest } = await import('../../src/services/requests.mjs');
  const { computeResult } = await import('../../src/services/results.mjs');
  const { getSettings } = await import('../../src/services/settings.mjs');
  const settings = { ...(await getSettings(ctx.store)), companyName: '=HYPERLINK("http://x","y")' };
  const loaded = await loadRequest(ctx.store, first.request.id);
  const report = buildReport({ settings, ...loaded, result: computeResult(settings, loaded.request, loaded.tasks), now: ctx.now() });
  assert.match(report.csv, /"'=HYPERLINK\(""http:\/\/x"",""y""\)"/);
});
