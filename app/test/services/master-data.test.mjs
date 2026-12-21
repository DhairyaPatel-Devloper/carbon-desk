import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeOptions } from '../../src/engine/catalogue.mjs';
import { deleteProduct, listProducts, saveProduct } from '../../src/services/products.mjs';
import { getSettings, saveSettings } from '../../src/services/settings.mjs';
import { deleteSupplier, listSuppliers, saveSupplier } from '../../src/services/suppliers.mjs';
import { checkProof } from '../../src/services/supplier-answer.mjs';
import { cleanText } from '../../src/services/validate.mjs';
import { context, exporter, pdfBytes } from '../helpers/world.mjs';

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

test('proof files: must begin and end like a PDF, JPEG or PNG; names are made safe', () => {
  const pdf = pdfBytes(50);
  const good = checkProof({ name: '../../etc/pass"wd<script>.exe', data: `data:application/pdf;base64,${pdf.toString('base64')}` });
  assert.equal(good.ok, true);
  assert.equal(good.value.contentType, 'application/pdf');
  assert.match(good.value.filename, /^[A-Za-z0-9 _-]+\.pdf$/);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(80, 1), Buffer.from('IEND'), Buffer.from([0xae, 0x42, 0x60, 0x82])]);
  assert.equal(checkProof({ name: 'a.png', data: png.toString('base64') }).value.filename, 'a.png');
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(80, 1), Buffer.from([0xff, 0xd9])]);
  assert.equal(checkProof({ name: 'photo.JPEG', data: jpg.toString('base64') }).value.filename, 'photo.jpg');

  const bad = (bytes) => checkProof({ name: 'verification report.pdf', data: Buffer.from(bytes).toString('base64') }).error?.code;
  assert.equal(bad('%PDF'), 'bad_file_type'); // four bytes only
  assert.equal(bad(`%PDF-1.4\n<html><script>alert(1)</script></html>${' '.repeat(80)}`), 'bad_file_type'); // no end marker
  assert.equal(bad(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('PK\u0003\u0004 a zip archive'.padEnd(90))])), 'bad_file_type');
  assert.equal(bad(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from('MZ a program'.padEnd(90))])), 'bad_file_type');
  assert.equal(bad('MZ executable'.padEnd(100)), 'bad_file_type');
  assert.equal(checkProof({ name: 'a.pdf', data: '!!!not base64!!!' }).error.code, 'bad_file');
  assert.equal(checkProof({ name: 'a.pdf', data: pdfBytes(3 * 1024 * 1024).toString('base64') }).error.code, 'file_too_large');
  assert.equal(checkProof(null).value, null);
  assert.equal(checkProof({ name: 'a.pdf', data: '' }).value, null);
});

test('a hostile file name cannot slow the server down', () => {
  const name = `x${'_'.repeat(400000)}x`;
  const started = Date.now();
  const r = checkProof({ name, data: pdfBytes().toString('base64') });
  assert.equal(r.ok, true);
  assert.ok(Date.now() - started < 200, `took ${Date.now() - started} ms`);
  assert.ok(r.value.filename.length <= 64);
});

test('numbers: "1,000" is refused with a clear message instead of being read as 1', async () => {
  const { toNumber } = await import('../../src/engine/result.mjs');
  const { number } = await import('../../src/services/validate.mjs');
  assert.equal(toNumber('1,000'), null);
  assert.equal(toNumber('12,345,678'), null);
  assert.equal(toNumber('1,5'), 1.5);
  assert.equal(toNumber('0,25'), 0.25);
  assert.equal(toNumber('1,000.5'), 1000.5);
  assert.equal(toNumber('1000'), 1000);
  assert.equal(Object.is(toNumber('-0'), 0), true);
  assert.equal(Object.is(toNumber(-0), 0), true);
  const r = number('1,000', { field: 'quantityT', label: 'Quantity in tonnes' });
  assert.equal(r.error.code, 'unclear_number');
  assert.match(r.error.message, /could mean two things/);
});

test('text fields refuse lists and objects, and drop direction-override characters', () => {
  assert.equal(cleanText(['OPS']), '');
  assert.equal(cleanText({ toString: () => 'x' }), '');
  assert.equal(cleanText('abc\u202Edef\u2066'), 'abcdef');
  assert.equal(cleanText(42), '42');
});

test('text cleaning removes control characters', () => {
  assert.equal(cleanText('  a\u0000b\u0007c\r\nd  '), 'abc\nd');
});
