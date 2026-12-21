// The exporter's suppliers of metal (mills and traders).

import { fail, ok } from '../engine/result.mjs';
import { newId } from './ids.mjs';
import * as v from './validate.mjs';

const key = (id) => `supplier:${id}`;
export const MAX_SUPPLIERS = 200;

export async function listSuppliers(store) {
  const rows = await store.list('supplier:');
  return rows.map((r) => r.value).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getSupplier(store, id) {
  if (typeof id !== 'string' || !/^sup_[a-f0-9]{12}$/.test(id)) return null;
  return (await store.get(key(id))) || null;
}

export async function saveSupplier(ctx, input) {
  const checked = v.all({
    name: v.text(input?.name, { field: 'name', label: 'Supplier name', max: 100 }),
    contactName: v.text(input?.contactName, { field: 'contactName', label: 'Contact person', max: 80, required: false }),
    email: v.email(input?.email, { field: 'email', label: 'Email' }),
    phone: v.text(input?.phone, { field: 'phone', label: 'Phone', max: 30, required: false }),
    country: v.text(input?.country, { field: 'country', label: 'Country', max: 80 }),
  });
  if (!checked.ok) return checked;
  if (checked.value.phone && !/^[0-9+()\-\s]{5,30}$/.test(checked.value.phone)) {
    return fail('bad_phone', 'Phone may contain digits, spaces, +, - and brackets only.', { field: 'phone' });
  }
  let existing = null;
  if (input?.id) {
    existing = await getSupplier(ctx.store, input.id);
    if (!existing) return fail('unknown_supplier', 'This supplier no longer exists.', { field: 'id' });
  } else if ((await ctx.store.list('supplier:')).length >= MAX_SUPPLIERS) {
    return fail('too_many', `This version holds up to ${MAX_SUPPLIERS} suppliers.`, {});
  }
  const supplier = {
    id: existing?.id || newId('sup'),
    ...checked.value,
    createdAt: existing?.createdAt || ctx.now().toISOString(),
    updatedAt: ctx.now().toISOString(),
  };
  await ctx.store.set(key(supplier.id), supplier);
  return ok(supplier);
}

export async function deleteSupplier(ctx, id) {
  const supplier = await getSupplier(ctx.store, id);
  if (!supplier) return fail('unknown_supplier', 'This supplier no longer exists.', { field: 'id' });
  const products = await ctx.store.list('product:');
  const used = products.map((r) => r.value).filter((prod) => (prod.inputs || []).some((x) => x.supplierId === id));
  if (used.length) {
    return fail('supplier_in_use', `${supplier.name} supplies ${used.map((x) => x.name).join(', ')}. Change those products first.`, {});
  }
  await ctx.store.del(key(id));
  return ok({ id });
}
