// The exporter's products: what is sold to the EU and which bought metal goes into it.

import { actualRoute, defaultRoute } from '../engine/calculate.mjs';
import { cnDigits, findGood, formatCn } from '../engine/catalogue.mjs';
// Actual numbers are calculated for goods made from bought metal in these two sectors.
const ACTUAL_SECTORS = ['Iron and steel', 'Aluminium'];
import { fail, ok } from '../engine/result.mjs';
import { newId } from './ids.mjs';
import { getSupplier } from './suppliers.mjs';
import * as v from './validate.mjs';

const key = (id) => `product:${id}`;
export const MAX_PRODUCTS = 100;
export const MAX_INPUTS = 8;
export const INPUT_SOURCES = ['supplier', 'scrap', 'eu'];

export async function listProducts(store) {
  const rows = await store.list('product:');
  return rows.map((r) => r.value).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProduct(store, id) {
  if (typeof id !== 'string' || !/^prd_[a-f0-9]{12}$/.test(id)) return null;
  return (await store.get(key(id))) || null;
}

export async function saveProduct(ctx, input, settings) {
  if (!settings) return fail('not_set_up', 'Finish the company settings first.', {});
  const name = v.text(input?.name, { field: 'name', label: 'Product name', max: 100 });
  if (!name.ok) return name;
  const good = findGood(input?.cn);
  if (!good.ok) return good;

  // The default route must work for this good in the exporter's country and year.
  const base = defaultRoute({ cn: input.cn, country: settings.country, year: settings.year });
  if (!base.ok) return base;

  const actualSupported = ACTUAL_SECTORS.includes(good.value.sector);
  const rawInputs = Array.isArray(input?.inputs) ? input.inputs : [];
  if (rawInputs.length > MAX_INPUTS) return fail('too_many_inputs', `List at most ${MAX_INPUTS} inputs.`, { field: 'inputs' });
  if (actualSupported && rawInputs.length === 0) {
    return fail('no_inputs', 'Add the metal bought for this product (or scrap), with tonnes used per tonne of product.', { field: 'inputs' });
  }

  const inputs = [];
  for (let i = 0; i < rawInputs.length; i += 1) {
    const raw = rawInputs[i] || {};
    const line = { line: i };
    const inputName = v.text(raw.name, { field: 'inputs.name', label: `Input ${i + 1}: name`, max: 80 });
    if (!inputName.ok) return fail(inputName.error.code, inputName.error.message, { field: inputName.error.field, ...line });
    const source = v.oneOf(raw.source, INPUT_SOURCES, { field: 'inputs.source', label: `Input ${i + 1}: where it comes from` });
    if (!source.ok) return fail(source.error.code, source.error.message, { field: source.error.field, ...line });
    const ratio = v.number(raw.tonnesPerTonne, { field: 'inputs.tonnesPerTonne', label: `Input ${i + 1}: tonnes per tonne of product`, min: 0, max: 20, moreThanMin: true });
    if (!ratio.ok) return fail(ratio.error.code, ratio.error.message, { field: ratio.error.field, ...line });

    let supplier = null;
    let cn = null;
    let country = null;
    if (source.value === 'supplier') {
      supplier = await getSupplier(ctx.store, raw.supplierId);
      if (!supplier) return fail('unknown_supplier', `Input ${i + 1}: choose the supplier.`, { field: 'inputs.supplierId', ...line });
      const inputGood = findGood(raw.cn);
      if (!inputGood.ok) return fail(inputGood.error.code, `Input ${i + 1}: ${inputGood.error.message}`, { field: 'inputs.cn', ...line, options: inputGood.error.options });
      cn = formatCn(cnDigits(raw.cn));
      country = supplier.country;
    } else if (source.value === 'eu' && raw.cn) {
      const inputGood = findGood(raw.cn);
      if (inputGood.ok) cn = formatCn(cnDigits(raw.cn));
    }
    inputs.push({
      id: typeof raw.id === 'string' && /^inp_[a-f0-9]{12}$/.test(raw.id) ? raw.id : newId('inp'),
      name: inputName.value,
      source: source.value,
      cn,
      country,
      tonnesPerTonne: ratio.value,
      supplierId: supplier?.id || null,
      supplierName: supplier?.name || null,
    });
  }

  if (actualSupported) {
    // A dry run of the real calculation catches wrong codes, missing benchmarks and a bad mass balance.
    const dry = actualRoute({
      cn: input.cn,
      year: settings.year,
      process: { directEmissionsT: 0, outputT: 1 },
      inputs: inputs.map((x) => ({ name: x.name, cn: x.cn, country: x.country, tonnesPerTonne: x.tonnesPerTonne, kind: x.source === 'supplier' ? 'default' : x.source })),
    });
    if (!dry.ok) {
      if (dry.error.code === 'route_needed' && dry.error.field === 'route' && dry.error.line === undefined) {
        return fail('makes_metal', 'This good is made by melting or smelting metal, and its benchmark depends on the furnace route. This version covers goods made from bought metal (bolts, wire, tubes, castings from bought ingots and so on), not the making of steel or aluminium itself.', { field: 'cn' });
      }
      return dry;
    }
  }

  let existing = null;
  if (input?.id) {
    existing = await getProduct(ctx.store, input.id);
    if (!existing) return fail('unknown_product', 'This product no longer exists.', { field: 'id' });
  } else if ((await ctx.store.list('product:')).length >= MAX_PRODUCTS) {
    return fail('too_many', `This version holds up to ${MAX_PRODUCTS} products.`, {});
  }

  const product = {
    id: existing?.id || newId('prd'),
    name: name.value,
    cn: formatCn(cnDigits(input.cn)),
    description: good.value.description,
    sector: good.value.sector,
    actualSupported,
    inputs,
    createdAt: existing?.createdAt || ctx.now().toISOString(),
    updatedAt: ctx.now().toISOString(),
  };
  await ctx.store.set(key(product.id), product);
  return ok(product, base.warnings);
}

export async function deleteProduct(ctx, id) {
  const product = await getProduct(ctx.store, id);
  if (!product) return fail('unknown_product', 'This product no longer exists.', { field: 'id' });
  await ctx.store.del(key(id));
  return ok({ id });
}
