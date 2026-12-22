import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findFigure, readProof } from '../../src/services/proof-reader.mjs';
import { PRESETS, quickStart } from '../../src/services/quick-start.mjs';
import { samplePdf } from '../../src/services/sample.mjs';
import { getSettings } from '../../src/services/settings.mjs';
import { exporter } from '../helpers/world.mjs';

const pdf = (...lines) => ({ contentType: 'application/pdf', bytes: samplePdf(['Verification statement', ...lines]) });
const said = (see, verifierName) => ({ answer: 'number', see, verifierName });

test('the figure is found in a PDF with the line around it, with a dot or a comma', async () => {
  const r = await readProof(pdf('Checked by Example Verify GmbH', 'Specific embedded emissions: 0,31 t CO2e per tonne'), said(0.31, 'Example Verify GmbH'));
  assert.equal(r.kind, 'read');
  assert.equal(r.figure, true);
  assert.equal(r.verifier, true);
  assert.match(r.line, /embedded emissions: 0,31 t/);
});

test('a different figure in the report is reported as not found', async () => {
  const r = await readProof(pdf('Specific embedded emissions: 1.31 t CO2e per tonne on 10.31.2026'), said(0.31, 'Someone'));
  assert.equal(r.figure, false);
  assert.equal(r.verifier, false);
});

test('photos, broken files and answers without a number never fail', async () => {
  assert.deepEqual(await readProof({ contentType: 'image/png', bytes: Buffer.alloc(9) }, said(1)), { kind: 'photo' });
  assert.deepEqual(await readProof({ contentType: 'application/pdf', bytes: Buffer.from('%PDF-1.4 nonsense %%EOF') }, said(1)), { kind: 'unreadable' });
  assert.equal(await readProof(pdf('x'), { answer: 'no_number' }), null);
  assert.equal(await readProof(null, said(1)), null);
});

test('part of a date or a longer number is not a match', () => {
  assert.equal(findFigure(['on 12.10.2026 and 1,234.5'], 12.1), null);
  assert.equal(findFigure(['a', 'value 2 t'], 2).page, 2);
});

test('quick start works for every product offered, and undoes its work when a step fails', async () => {
  const { ctx } = await exporter();
  const settings = await getSettings(ctx.store);
  const base = { buyerName: 'Buyer', quantityT: '10', dueDate: '2027-01-15', mills: [{ name: 'Mill One', country: 'China' }, { name: 'Mill Two', country: 'India' }] };
  for (const preset of PRESETS) {
    const r = await quickStart(ctx, settings, { ...base, product: preset.key, fuelQuantity: '5', outputT: '100', fuelUnit: 't' });
    assert.equal(r.ok, true, `${preset.key}: ${r.error?.message}`);
    assert.equal(r.value.links.length, 2);
    assert.equal(r.value.result.ready, true, preset.key);
    assert.ok(r.value.result.default.costEur > 0);
  }
  const before = (await ctx.store.list('supplier:')).length;
  assert.equal((await quickStart(ctx, settings, { ...base, product: 'bolts', quantityT: 'ten' })).error.field, 'quantityT');
  assert.equal((await quickStart(ctx, settings, { ...base, product: 'bolts', mills: [base.mills[0], { name: '', country: 'India' }] })).error.mill, 1);
  assert.equal((await quickStart(ctx, settings, { ...base, product: 'bolts', outputT: '5' })).error.field, 'fuelQuantity');
  assert.equal((await ctx.store.list('supplier:')).length, before);
});
