// A user's own first order in one step: the mills, the product and the buyer's request are made
// together through the same services as the separate screens. If a step fails, what was made is removed.

import { fail, ok } from '../engine/result.mjs';
import { deleteProduct, saveProduct } from './products.mjs';
import { createRequest, getRequest, saveOwnData } from './requests.mjs';
import { deleteSupplier, saveSupplier } from './suppliers.mjs';
import * as v from './validate.mjs';

// Common goods made from bought metal. The tonnes are a usual allowance for waste and can be changed.
export const PRESETS = Object.freeze([
  { key: 'bolts', name: 'Steel bolts and screws', cn: '7318 15 88', input: 'Wire rod', inputCn: '7213', tonnes: 1.05 },
  { key: 'nuts', name: 'Steel nuts', cn: '7318 16 92', input: 'Wire rod', inputCn: '7213', tonnes: 1.08 },
  { key: 'washers', name: 'Steel washers', cn: '7318 22 00', input: 'Hot-rolled coil', inputCn: '7208', tonnes: 1.12 },
  { key: 'wire', name: 'Steel wire', cn: '7217 10 90', input: 'Wire rod', inputCn: '7213', tonnes: 1.03 },
  { key: 'tubes', name: 'Welded steel tubes', cn: '7306 30 77', input: 'Hot-rolled coil', inputCn: '7208', tonnes: 1.04 },
  { key: 'structures', name: 'Steel structures and parts', cn: '7308 90 98', input: 'Hot-rolled plate', inputCn: '7208', tonnes: 1.06 },
  { key: 'profiles', name: 'Aluminium profiles', cn: '7604 29 90', input: 'Aluminium billet', inputCn: '7601', tonnes: 1.05 },
]);

export const MAX_MILLS = 3;

export async function quickStart(ctx, settings, input) {
  if (!settings) return fail('not_set_up', 'Finish the company settings first.', {});
  const preset = PRESETS.find((x) => x.key === input?.product);
  if (!preset) return fail('unknown_product', 'Choose what you sell.', { field: 'product' });
  const mills = Array.isArray(input?.mills) ? input.mills : [];
  if (!mills.length || mills.length > MAX_MILLS) return fail('bad_mills', `Add one to ${MAX_MILLS} mills.`, { field: 'mills' });
  const hasFuel = String(input?.fuelQuantity ?? '').trim() !== '';
  const hasOutput = String(input?.outputT ?? '').trim() !== '';
  if (hasFuel !== hasOutput) return fail('required', 'Fill in both the fuel and the tonnes made, or leave both empty.', { field: hasFuel ? 'outputT' : 'fuelQuantity' });
  if (hasOutput) {
    // Checked before anything is created, because these are saved last.
    const own = v.all({
      fuelQuantity: v.number(input.fuelQuantity, { field: 'fuelQuantity', label: 'Fuel burned', min: 0, max: 1e9 }),
      outputT: v.number(input.outputT, { field: 'outputT', label: 'Tonnes made', min: 0, max: 1e9, moreThanMin: true }),
    });
    if (!own.ok) return own;
  }

  // The order comes first on the form, so its gaps are named first and nothing is made for them.
  const order = v.all({
    buyerName: v.text(input?.buyerName, { field: 'buyerName', label: 'Buyer', max: 120 }),
    quantityT: v.number(input?.quantityT, { field: 'quantityT', label: 'Quantity in tonnes', min: 0, max: 1e6, moreThanMin: true }),
    dueDate: v.isoDate(input?.dueDate, { field: 'dueDate', label: 'Due date' }),
  });
  if (!order.ok) return order;

  const made = { suppliers: [], product: null };
  const undo = async (error, extra = {}) => {
    if (made.product) await deleteProduct(ctx, made.product);
    for (const id of made.suppliers) await deleteSupplier(ctx, id);
    return fail(error.code, error.message, { ...error, ...extra });
  };

  for (let i = 0; i < mills.length; i += 1) {
    const mill = await saveSupplier(ctx, { name: mills[i]?.name, email: mills[i]?.email, country: mills[i]?.country });
    if (!mill.ok) return undo(mill.error, { mill: i });
    made.suppliers.push(mill.value.id);
  }
  // The metal is shared equally between the mills; the split can be changed under Products.
  const each = Math.round((preset.tonnes / mills.length) * 10000) / 10000;
  const product = await saveProduct(
    ctx,
    { name: preset.name, cn: preset.cn, inputs: made.suppliers.map((supplierId) => ({ name: preset.input, source: 'supplier', supplierId, cn: preset.inputCn, tonnesPerTonne: each })) },
    settings
  );
  if (!product.ok) return undo(product.error);
  made.product = product.value.id;

  const created = await createRequest(ctx, { buyerName: input.buyerName, buyerRef: input.buyerRef, productId: product.value.id, quantityT: input.quantityT, year: settings.year, dueDate: input.dueDate });
  if (!created.ok) return undo(created.error);
  const warnings = [...(created.warnings || [])];
  if (!hasOutput) return ok(created.value, warnings);

  // The request exists now, so a problem with the factory's own figures is a note, not a failure.
  const own = { fuel: { fuels: [{ fuel: input.fuel || 'natural_gas', quantity: input.fuelQuantity, unit: input.fuelUnit || 'GJ' }] }, production: { outputT: input.outputT } };
  // The two figures are separate tasks, so they are saved side by side to keep the wait short.
  const kinds = ['fuel', 'production'];
  const saved = await Promise.all(kinds.map((kind) => saveOwnData(ctx, created.value.request.id, created.value.tasks.find((t) => t.kind === kind).id, own[kind])));
  saved.forEach((r, i) => {
    if (!r.ok) warnings.push(`${kinds[i] === 'fuel' ? 'Fuel' : 'Tonnes made'}: ${r.error.message}`);
  });
  const latest = await getRequest(ctx, created.value.request.id);
  return ok({ ...(latest.ok ? latest.value : created.value), links: created.value.links }, warnings);
}
