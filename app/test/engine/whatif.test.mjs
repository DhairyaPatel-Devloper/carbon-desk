import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whatIf } from '../../src/engine/index.mjs';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `expected ${expected}, got ${actual}`);

const BASE = {
  cn: '7318 15 88',
  country: 'India',
  year: 2026,
  quantityT: 100,
  priceEur: 82.32,
  process: { fuels: [{ fuel: 'residual_fuel_oil', quantity: 30, unit: 't' }], outputT: 1000 },
};

test('an unverified supplier estimate becomes a calculated "get it verified" action', () => {
  const r = whatIf({ ...BASE, inputs: [{ name: 'Mill A', cn: '7213', country: 'India', tonnesPerTonne: 1.05, kind: 'estimate', see: 0.25, route: 'E' }] });
  assert.equal(r.ok, true);
  const a = r.value.actions.find((x) => x.type === 'verify_supplier');
  assert.equal(a.status, 'calculated');
  // default input: 1.05 x (4.697 - 1.3299) = 3.535455 ; verified: 1.05 x (0.25 - 0.06435) = 0.1949325
  close(a.savingPerTonneEur, (3.535455 - 0.1949325) * 82.32);
  close(a.savingTotalEur, (3.535455 - 0.1949325) * 82.32 * 100);
  assert.equal(r.value.actions[0].id, a.id); // biggest saving first
});

test('a supplier with no data is listed as "needs a number" with the amount at stake, not an invented saving', () => {
  const r = whatIf({ ...BASE, inputs: [{ name: 'Mill B', cn: '7213', country: 'India', tonnesPerTonne: 1.05, kind: 'default' }] });
  const a = r.value.actions.find((x) => x.type === 'ask_supplier');
  assert.equal(a.status, 'needs_number');
  assert.equal(a.savingPerTonneEur, undefined);
  close(a.atStakePerTonneEur, 3.535455 * 82.32);
});

test('fuel actions: 10% less fuel and a switch to natural gas at the same energy', () => {
  const r = whatIf({ ...BASE, inputs: [{ name: 'Mill B', cn: '7213', country: 'India', tonnesPerTonne: 1.05, kind: 'default' }] });
  const cut = r.value.actions.find((x) => x.type === 'cut_fuel');
  // 30 t fuel oil = 30 x 40.4 x 77.4 / 1000 = 93.8088 t CO2 ; 10% of that per 1000 t product
  close(cut.savingPerTonneEur, (93.8088 * 0.1 / 1000) * 82.32);
  const sw = r.value.actions.find((x) => x.type === 'switch_fuel');
  // same energy 1212 GJ on gas: 1212 x 56.1 / 1000 = 67.9932 t CO2
  close(sw.savingPerTonneEur, ((93.8088 - 67.9932) / 1000) * 82.32);
});

test('no fuel-switch action when the fuel is already natural gas', () => {
  const r = whatIf({ ...BASE, process: { fuels: [{ fuel: 'natural_gas', quantity: 30, unit: 't' }], outputT: 1000 }, inputs: [{ tonnesPerTonne: 1.02, kind: 'scrap' }] });
  assert.equal(r.value.actions.some((x) => x.type === 'switch_fuel'), false);
});

test('ranking: the biggest lever first, whether it is a calculated saving or an amount at stake', () => {
  const r = whatIf({
    ...BASE,
    inputs: [
      { name: 'Mill A', cn: '7213', country: 'India', tonnesPerTonne: 0.5, kind: 'estimate', see: 0.25, route: 'E' },
      { name: 'Mill B', cn: '7213', country: 'India', tonnesPerTonne: 0.55, kind: 'default' },
    ],
  });
  const weights = r.value.actions.map((a) => (a.status === 'calculated' ? a.savingPerTonneEur : a.atStakePerTonneEur));
  assert.deepEqual(weights, [...weights].sort((a, b) => b - a));
  // Mill B (no data, 0.55 t) carries more than Mill A's verification (0.5 t) and far more than any fuel step.
  assert.deepEqual(r.value.actions.slice(0, 2).map((a) => a.type), ['ask_supplier', 'verify_supplier']);
  assert.equal(r.value.actions[0].savingPerTonneEur, undefined); // at stake is never shown as a saving
});

test('errors from the comparison are passed through', () => {
  assert.equal(whatIf({ ...BASE, inputs: [] }).error.code, 'no_inputs');
});
