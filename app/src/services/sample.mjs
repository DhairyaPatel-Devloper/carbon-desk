// A sample exporter, so a new user (or a judge) can see the whole flow in two minutes.
// Everything it creates is labelled "(sample)" and is built through the same services a real
// user goes through, including the supplier answering through a private link.
// The supplier and factory figures are illustrative inputs; the EU values are the official ones.

import { fail, ok } from '../engine/result.mjs';
import { deleteProduct, listProducts, saveProduct } from './products.mjs';
import { createRequest, removeRequest, saveOwnData, submitSupplierAnswer } from './requests.mjs';
import { getSettings } from './settings.mjs';
import { deleteSupplier, listSuppliers, saveSupplier } from './suppliers.mjs';

// A small, valid one-page PDF that says plainly what it is.
export function samplePdf(lines) {
  const esc = (s) => String(s).replace(/[\\()]/g, (c) => `\\${c}`);
  const text = lines.map((line, i) => `BT /F1 ${i === 0 ? 16 : 11} Tf 60 ${760 - i * 26} Td (${esc(line)}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const mark = async (store, key) => {
  const value = await store.get(key);
  if (value) await store.set(key, { ...value, sample: true });
};
const plusDays = (now, days) => new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10);

export async function hasSample(store) {
  return (await listSuppliers(store)).some((x) => x.sample) || (await store.list('request:')).some((r) => r.value.sample);
}

export async function loadSample(ctx) {
  const settings = await getSettings(ctx.store);
  if (!settings) return fail('not_set_up', 'Finish the company settings first.', {});
  if (await hasSample(ctx.store)) return fail('sample_exists', 'The sample is already loaded. Remove it first to load it again.', {});
  const warnings = [];
  const must = (r) => {
    if (!r.ok) throw Object.assign(new Error(r.error.message), { result: r });
    warnings.push(...(r.warnings || []));
    return r.value;
  };

  try {
    const millA = must(await saveSupplier(ctx, { name: 'Mill A, scrap-based (sample)', contactName: 'Ravi (sample)', country: settings.country }));
    const millB = must(await saveSupplier(ctx, { name: 'Mill B, blast furnace (sample)', contactName: 'Meena (sample)', country: settings.country }));
    await mark(ctx.store, `supplier:${millA.id}`);
    await mark(ctx.store, `supplier:${millB.id}`);

    const bolts = must(
      await saveProduct(
        ctx,
        {
          name: 'Hex bolts M12 (sample)',
          cn: '7318 15 88',
          inputs: [
            { name: 'Wire rod', source: 'supplier', supplierId: millA.id, cn: '7213', tonnesPerTonne: 0.6 },
            { name: 'Wire rod', source: 'supplier', supplierId: millB.id, cn: '7213', tonnesPerTonne: 0.45 },
          ],
        },
        settings
      )
    );
    const washers = must(
      await saveProduct(ctx, { name: 'Steel washers (sample)', cn: '7318 22 00', inputs: [{ name: 'Hot-rolled coil', source: 'supplier', supplierId: millB.id, cn: '7208', tonnesPerTonne: 1.12 }] }, settings)
    );
    await mark(ctx.store, `product:${bolts.id}`);
    await mark(ctx.store, `product:${washers.id}`);

    // Request 1: own data is in, one supplier has answered and waits for a check, one has not.
    const first = must(await createRequest(ctx, { buyerName: 'Nordbolt GmbH (sample)', buyerRef: 'PO-4411', productId: bolts.id, quantityT: 100, year: settings.year, dueDate: plusDays(ctx.now(), 10), note: 'Sample request. Safe to remove.' }));
    await mark(ctx.store, `request:${first.request.id}`);
    const task = (kind) => first.tasks.find((x) => x.kind === kind);
    must(await saveOwnData(ctx, first.request.id, task('fuel').id, { fuels: [{ fuel: 'residual_fuel_oil', quantity: 30, unit: 't' }, { fuel: 'diesel', quantity: 8, unit: 't' }] }));
    must(await saveOwnData(ctx, first.request.id, task('production').id, { outputT: 1000 }));
    const linkA = first.links.find((l) => l.supplierName === millA.name);
    const token = new URL(linkA.url).searchParams.get('t');
    const proof = samplePdf([
      'SAMPLE DOCUMENT - NOT A REAL VERIFICATION REPORT',
      'Created by the Carbon Desk sample exporter to show where proof files go.',
      `Installation: Mill A, scrap-based (sample), ${settings.country}`,
      `Reporting period: ${settings.year}`,
      'Specific embedded emissions (direct): 0.25 t CO2e per tonne (illustrative)',
      'Production route: carbon steel, scrap / electric arc furnace',
    ]);
    must(
      await submitSupplierAnswer(
        ctx,
        token,
        { answer: 'number', see: '0.25', period: String(Math.min(settings.year, ctx.now().getUTCFullYear())), installation: 'Mill A melt shop (sample)', country: settings.country, route: 'E', verified: 'yes', contactName: 'Ravi (sample)', contact: 'sample@example.invalid', note: 'Sample answer with an illustrative figure.' },
        { name: 'SAMPLE verification report.pdf', data: proof.toString('base64') }
      )
    );

    // Request 2: nothing collected yet.
    const second = must(await createRequest(ctx, { buyerName: 'Baltic Fixings AB (sample)', buyerRef: 'RFQ-208', productId: washers.id, quantityT: 40, year: settings.year, dueDate: plusDays(ctx.now(), 4), note: 'Sample request. Safe to remove.' }));
    await mark(ctx.store, `request:${second.request.id}`);

    return ok({ requestId: first.request.id, links: first.links.filter((l) => l.supplierName !== millA.name) }, [...new Set(warnings)]);
  } catch (err) {
    if (err.result) return err.result;
    throw err;
  }
}

// Removes everything the sample created from the app. Jira work items stay, labelled as sample.
export async function removeSample(ctx) {
  let removed = 0;
  for (const row of await ctx.store.list('request:')) {
    if (row.value.sample) {
      await removeRequest(ctx, row.value.id);
      removed += 1;
    }
  }
  for (const product of await listProducts(ctx.store)) {
    if (product.sample) {
      await deleteProduct(ctx, product.id);
      removed += 1;
    }
  }
  for (const supplier of await listSuppliers(ctx.store)) {
    if (supplier.sample) {
      const r = await deleteSupplier(ctx, supplier.id);
      if (r.ok) removed += 1;
    }
  }
  return ok({ removed });
}
