import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeOptions } from '../../src/engine/catalogue.mjs';
import { deleteProduct, listProducts, saveProduct } from '../../src/services/products.mjs';
import { getSettings, saveSettings } from '../../src/services/settings.mjs';
import { deleteSupplier, listSuppliers, saveSupplier } from '../../src/services/suppliers.mjs';
import { checkProof } from '../../src/services/supplier-answer.mjs';
import { cleanText } from '../../src/services/validate.mjs';
import { context, exporter } from '../helpers/world.mjs';

test('settings: the country must be in the EU tables and the project must exist', async () => {
  const { ctx } = context();
  const base = { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 };
  assert.equal((await saveSettings(ctx, { ...base, country: 'Atlantis' })).error.code, 'unknown_country');
  assert.equal((await saveSettings(ctx, { ...base, projectKey: 'NOPE' })).error.code, 'unknown_project');
  assert.equal((await saveSettings(ctx, { ...base, year: 2040 })).error.code, 'too_large');
  assert.equal((await saveSettings(ctx, { ...base, priceEur: 5000 })).error.code, 'too_large');
  assert.equal(await getSettings(ctx.store), null);
  const saved = await saveSettings(ctx, base);
  assert.equal(saved.ok, true);
  assert.equal(saved.value.projectId, '10000');
  assert.equal(saved.value.priceEur, null); // null = latest published price
});

test('products: the CN code, inputs and mass balance are checked with the real calculation', async () => {
  const { ctx, settings, mill, product } = await exporter();
  assert.equal(product.cn, '7318 15 88');
  assert.equal(product.sector, 'Iron and steel');
  assert.equal(product.actualSupported, true);
  assert.equal(product.inputs[0].supplierName, 'Mill A');
  const input = { name: 'Wire rod', source: 'supplier', supplierId: mill.id, cn: '7213', tonnesPerTonne: 1.05 };
  const save = (patch) => saveProduct(ctx, { name: 'Bolts', cn: '7318 15 88', inputs: [input], ...patch }, settings);
  assert.equal((await save({ cn: '1234' })).error.code, 'not_a_cbam_good');
  assert.equal((await save({ cn: '7318 15' })).error.code, 'needs_more_digits');
  assert.equal((await save({ inputs: [] })).error.code, 'no_inputs');
  assert.equal((await save({ inputs: [{ ...input, tonnesPerTonne: 0.2 }] })).error.code, 'mass_balance');
  assert.equal((await save({ inputs: [{ ...input, supplierId: 'sup_ffffffffffff' }] })).error.code, 'unknown_supplier');
  assert.equal((await save({ inputs: [{ ...input, source: 'magic' }] })).error.code, 'not_allowed');
  assert.equal((await save({ inputs: [{ name: 'Scrap', source: 'scrap', tonnesPerTonne: 1.1 }] })).ok, true);
  assert.equal((await saveProduct(ctx, { name: 'x', cn: '7318 15 88', inputs: [input] }, null)).error.code, 'not_set_up');
  assert.equal((await listProducts(ctx.store)).length, 2);

  // Editing keeps the id; a supplier in use cannot be deleted.
  const edited = await saveProduct(ctx, { ...product, name: 'Hex bolts M12 (8.8)' }, settings);
  assert.equal(edited.value.id, product.id);
  assert.equal(edited.value.inputs[0].id, product.inputs[0].id);
  assert.equal((await deleteSupplier(ctx, mill.id)).error.code, 'supplier_in_use');
  assert.equal((await deleteProduct(ctx, product.id)).ok, true);
  assert.equal((await deleteSupplier(ctx, mill.id)).ok, true);
  assert.equal((await listSuppliers(ctx.store)).length, 0);
});

test('products outside iron, steel and aluminium are kept as default-only', async () => {
  const { ctx, settings } = await exporter();
  const cement = await saveProduct(ctx, { name: 'Grey cement', cn: '2523 29 00', inputs: [] }, settings);
  assert.equal(cement.ok, true, cement.error?.message);
  assert.equal(cement.value.actualSupported, false);
});

test('suppliers: contact details are checked', async () => {
  const { ctx } = context();
  const base = { name: 'Mill B', country: 'India' };
  assert.equal((await saveSupplier(ctx, { ...base, email: 'not-an-email' })).error.code, 'bad_email');
  assert.equal((await saveSupplier(ctx, { ...base, phone: '<script>' })).error.code, 'bad_phone');
  assert.equal((await saveSupplier(ctx, { ...base, name: '' })).error.code, 'required');
  assert.equal((await saveSupplier(ctx, { ...base, id: 'sup_000000000000' })).error.code, 'unknown_supplier');
  const ok = await saveSupplier(ctx, { ...base, email: 'a@b.example', phone: '+91 281 2345678' });
  assert.equal(ok.ok, true);
});

test('route options come from the benchmark table', () => {
  assert.deepEqual(routeOptions('7213', 2026).map((r) => r.letter), ['C', 'D', 'E']);
  assert.equal(routeOptions('7213', 2026)[2].label, 'Carbon steel, scrap / electric arc furnace');
  assert.deepEqual(routeOptions('7601', 2026).map((r) => r.letter), ['K', 'L']);
});

test('proof files: only real PDF, JPEG or PNG bytes under the size limit; names are made safe', () => {
  const pdf = Buffer.concat([Buffer.from('%PDF-1.7'), Buffer.alloc(50)]);
  const good = checkProof({ name: '../../etc/pass"wd<script>.exe', data: `data:application/pdf;base64,${pdf.toString('base64')}` });
  assert.equal(good.ok, true);
  assert.equal(good.value.contentType, 'application/pdf');
  assert.match(good.value.filename, /^[A-Za-z0-9 _-]+\.pdf$/);
  assert.equal(checkProof({ name: 'a.png', data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]).toString('base64') }).value.filename, 'a.png');
  assert.equal(checkProof({ name: 'a.jpg', data: Buffer.from('MZ executable').toString('base64') }).error.code, 'bad_file_type');
  assert.equal(checkProof({ name: 'a.pdf', data: '!!!not base64!!!' }).error.code, 'bad_file');
  assert.equal(checkProof({ name: 'a.pdf', data: Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(3 * 1024 * 1024)]).toString('base64') }).error.code, 'file_too_large');
  assert.equal(checkProof(null).value, null);
  assert.equal(checkProof({ name: 'a.pdf', data: '' }).value, null);
});

test('text cleaning removes control characters', () => {
  assert.equal(cleanText('  a\u0000b\u0007c\r\nd  '), 'abc\nd');
});
