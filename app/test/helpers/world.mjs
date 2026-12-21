// A ready-made exporter for the service tests: store, fake Jira, settings, one supplier, one product.

import { makeJira } from '../../src/jira/client.mjs';
import { saveProduct } from '../../src/services/products.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { saveSupplier } from '../../src/services/suppliers.mjs';
import { memoryStore } from '../../src/store/memory-store.mjs';
import { fakeJiraTransport } from './fake-jira.mjs';

export function context(options = {}) {
  const fake = fakeJiraTransport(options);
  const clock = { now: new Date('2026-12-21T10:00:00Z') };
  const ctx = {
    store: memoryStore(),
    jira: makeJira(fake.request),
    user: { accountId: 'acc-1', displayName: 'Asha Patel' },
    now: () => new Date(clock.now),
    formUrl: async () => 'https://forms.example.invalid/x1/abc',
  };
  return { ctx, fake, clock };
}

export async function exporter(options = {}) {
  const world = context(options);
  const { ctx } = world;
  const settings = await saveSettings(ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026, priceEur: 82.32 });
  if (!settings.ok) throw new Error(settings.error.message);
  const mill = await saveSupplier(ctx, { name: 'Mill A', contactName: 'Ravi', email: 'ravi@mill-a.example', phone: '+91 98765 43210', country: 'India' });
  if (!mill.ok) throw new Error(mill.error.message);
  const product = await saveProduct(
    ctx,
    { name: 'Hex bolts M12', cn: '7318 15 88', inputs: [{ name: 'Wire rod', source: 'supplier', supplierId: mill.value.id, cn: '7213', tonnesPerTonne: 1.05 }] },
    settings.value
  );
  if (!product.ok) throw new Error(product.error.message);
  return { ...world, settings: settings.value, mill: mill.value, product: product.value };
}

// A file that starts and ends like a PDF (the app checks both ends).
export const pdfBytes = (filler = 200) => Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(filler, 0x20), Buffer.from('\n%%EOF\n')]);
export const PDF = pdfBytes().toString('base64');
export const tokenOf = (url) => new URL(url).searchParams.get('t');
