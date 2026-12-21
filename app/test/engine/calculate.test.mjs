// Each expected number below is worked out by hand in the comment next to it,
// from the official values checked in data.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultRoute, actualRoute, compare, trajectory } from '../../src/engine/index.mjs';

const close = (actual, expected, msg) => assert.ok(Math.abs(actual - expected) < 1e-6, `${msg || ''} expected ${expected}, got ${actual}`);

const BOLTS = { cn: '7318 15 88', country: 'India', year: 2026, quantityT: 100, priceEur: 82.32 };
const WIRE_ROD_DEFAULT = { name: 'Wire rod mill', cn: '7213', country: 'India', tonnesPerTonne: 1.05, kind: 'default' };
const PROCESS = { directEmissionsT: 120, outputT: 1000 }; // 0.12 t CO2 per tonne of bolts

test('default route: Indian bolts in 2026', () => {
  const r = defaultRoute(BOLTS);
  assert.equal(r.ok, true);
  close(r.value.see, 6.292); //            5.72 x 1.10
  close(r.value.sefa, 1.3299); //          0.975 x 1.0 x 1.364 (Column B, route C)
  close(r.value.certificatesPerTonne, 4.9621);
  close(r.value.costPerTonneEur, 408.480072); // 4.9621 x 82.32
  close(r.value.costEur, 40848.0072);
  assert.equal(r.value.benchmark.marker, '(C)');
  assert.deepEqual(r.warnings, []);
});

test('default route: mark-up and CBAM factor change with the year', () => {
  close(defaultRoute({ ...BOLTS, year: 2027 }).value.certificatesPerTonne, 5.5682); // 5.72x1.2 - 0.95x1.364
  close(defaultRoute({ ...BOLTS, year: 2028 }).value.certificatesPerTonne, 6.2084); // 5.72x1.3 - 0.90x1.364
  const last = defaultRoute({ ...BOLTS, year: 2034 });
  close(last.value.certificatesPerTonne, 7.436); // no free allocation left
  assert.ok(last.warnings.some((w) => /preliminary/.test(w)));
});

test('default route: fertiliser uses the 1% mark-up (cross-check: Egyptian urea)', () => {
  // 1.390 x 1.01 = 1.4039 ; 0.975 x 0.902 = 0.87945 ; difference 0.52445
  const r = defaultRoute({ cn: '3102 10 19', country: 'Egypt', year: 2026 });
  assert.equal(r.ok, true);
  assert.equal(r.value.markup, 0.01);
  close(r.value.see, 1.4039);
  close(r.value.sefa, 0.87945);
  close(r.value.certificatesPerTonne, 0.52445);
  close(defaultRoute({ cn: '3102 10 19', country: 'Egypt', year: 2030 }).value.certificatesPerTonne, 0.93937); // 1.4039 - 0.515x0.902
});

test('default route: never negative', () => {
  // Agglomerated ore: default 0.34 x 1.1 = 0.374 against a small benchmark; stays >= 0 either way
  const r = defaultRoute({ cn: '2601 12 00', country: 'India', year: 2026 });
  assert.equal(r.ok, true);
  assert.ok(r.value.certificatesPerTonne >= 0);
});

test('default route: unknown country falls back and warns', () => {
  const r = defaultRoute({ ...BOLTS, country: 'Atlantis' });
  assert.equal(r.ok, true);
  assert.ok(r.warnings.some((w) => /other countries/.test(w)));
});

test('default route: input checks', () => {
  assert.equal(defaultRoute({ ...BOLTS, year: 2025 }).error.code, 'bad_year');
  assert.equal(defaultRoute({ ...BOLTS, year: 2026.5 }).error.code, 'bad_year');
  assert.equal(defaultRoute({ ...BOLTS, priceEur: -5 }).error.code, 'bad_price');
  assert.equal(defaultRoute({ ...BOLTS, quantityT: -1 }).error.code, 'bad_quantity');
  assert.equal(defaultRoute({ ...BOLTS, cn: '8703' }).error.code, 'not_a_cbam_good');
  assert.equal(defaultRoute({ ...BOLTS, cn: '7318 15' }).error.code, 'needs_more_digits');
  assert.equal(defaultRoute(undefined).error.code, 'bad_year');
});

test('default route: price defaults to the latest published one and says so', () => {
  const r = defaultRoute({ cn: BOLTS.cn, country: 'India', year: 2026 });
  assert.equal(r.value.priceEur, 82.32);
  assert.match(r.value.priceBasis, /2026-Q3/);
  assert.equal(r.value.costEur, null); // no shipment size given
});

test('actual route: own process plus a supplier on default values', () => {
  const r = actualRoute({ ...BOLTS, process: PROCESS, inputs: [WIRE_ROD_DEFAULT] });
  assert.equal(r.ok, true);
  close(r.value.process.see, 0.12);
  close(r.value.inputs[0].see, 4.697); //            4.27 x 1.10
  close(r.value.see, 5.05185); //                    0.12 + 1.05 x 4.697
  close(r.value.process.sefa, 0.03705); //           0.975 x 0.038 (Column A)
  close(r.value.inputs[0].sefa, 1.3299); //          0.975 x 1.364 (Column B, route C)
  close(r.value.sefa, 1.433445); //                  0.03705 + 1.05 x 1.3299
  close(r.value.certificatesPerTonne, 3.618405);
  assert.deepEqual(r.value.inputsOnDefault, ['Wire rod mill']);
  assert.equal(r.value.verified, false);
  assert.ok(r.warnings.some((w) => /accredited verifier/.test(w)));
});

test('actual route: a verified supplier value replaces the default', () => {
  const r = actualRoute({
    ...BOLTS,
    process: { ...PROCESS, verified: true },
    inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'verified', see: 0.25, sefa: 0.06435 }],
  });
  assert.equal(r.ok, true);
  close(r.value.see, 0.3825); //                     0.12 + 1.05 x 0.25
  close(r.value.sefa, 0.1046175); //                 0.03705 + 1.05 x 0.06435
  close(r.value.certificatesPerTonne, 0.2778825);
  close(r.value.costPerTonneEur, 22.8752874);
  assert.equal(r.value.verified, true);
  assert.deepEqual(r.value.inputsOnDefault, []);
  assert.deepEqual(r.warnings, []);
});

test('actual route: a verified value without the free allocation figure uses Column B for the declared route', () => {
  const r = actualRoute({ ...BOLTS, process: PROCESS, inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'verified', see: 0.25, route: 'E' }] });
  assert.equal(r.ok, true);
  close(r.value.inputs[0].sefa, 0.06435); //         0.975 x 0.066 (route E, scrap / electric arc furnace)
  assert.match(r.value.inputs[0].sefaBasis, /Column B/);
});

test('actual route: scrap and EU-made inputs count as zero', () => {
  const r = actualRoute({
    ...BOLTS,
    process: PROCESS,
    inputs: [
      { name: 'Own scrap', tonnesPerTonne: 0.4, kind: 'scrap' },
      { name: 'EU wire', cn: '7213', tonnesPerTonne: 0.65, kind: 'eu' },
    ],
  });
  assert.equal(r.ok, true);
  close(r.value.see, 0.12);
  close(r.value.sefa, 0.03705);
  close(r.value.certificatesPerTonne, 0.08295);
});

test('actual route: one verified and one default supplier together', () => {
  const r = actualRoute({
    ...BOLTS,
    process: PROCESS,
    inputs: [
      { name: 'Mill A', cn: '7213', country: 'India', tonnesPerTonne: 0.6, kind: 'verified', see: 0.3, sefa: 0.06435 },
      { name: 'Mill B', cn: '7213', country: 'India', tonnesPerTonne: 0.45, kind: 'default' },
    ],
  });
  assert.equal(r.ok, true);
  close(r.value.see, 0.12 + 0.6 * 0.3 + 0.45 * 4.697); // 2.41365
  close(r.value.sefa, 0.03705 + 0.6 * 0.06435 + 0.45 * 1.3299); // 0.674115
  assert.deepEqual(r.value.inputsOnDefault, ['Mill B']);
});

test('actual route: own emissions from fuel bills', () => {
  // 40 t natural gas -> 40 x 2.6928 = 107.712 t CO2 ; per tonne of product 0.107712
  const r = actualRoute({
    ...BOLTS,
    process: { fuels: [{ fuel: 'natural_gas', quantity: 40, unit: 't' }], outputT: 1000 },
    inputs: [WIRE_ROD_DEFAULT],
  });
  assert.equal(r.ok, true);
  close(r.value.process.directEmissionsT, 107.712);
  close(r.value.process.see, 0.107712);
  assert.equal(r.value.process.fuels.length, 1);
});

test('actual route: estimates count only in the "potential" scenario', () => {
  const inputs = [{ ...WIRE_ROD_DEFAULT, kind: 'estimate', see: 0.25, route: 'E' }];
  const now = actualRoute({ ...BOLTS, process: PROCESS, inputs });
  close(now.value.certificatesPerTonne, 3.618405); // default applies
  assert.match(now.value.inputs[0].basis, /not verified/);
  const potential = actualRoute({ ...BOLTS, process: PROCESS, inputs, mode: 'potential' });
  close(potential.value.certificatesPerTonne, 0.2778825);
  assert.equal(potential.value.verified, false);
  assert.ok(potential.warnings.some((w) => /not verified/.test(w)));
});

test('actual route: input checks', () => {
  const base = { ...BOLTS, process: PROCESS, inputs: [WIRE_ROD_DEFAULT] };
  assert.equal(actualRoute({ ...base, process: { directEmissionsT: -1, outputT: 1000 } }).error.code, 'bad_direct_emissions');
  assert.equal(actualRoute({ ...base, process: { directEmissionsT: 1, outputT: 0 } }).error.code, 'bad_output');
  assert.equal(actualRoute({ ...base, process: { directEmissionsT: 1e9, outputT: 1 } }).error.code, 'implausible_process');
  assert.equal(actualRoute({ ...base, inputs: [] }).error.code, 'no_inputs');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, tonnesPerTonne: 0.1 }] }).error.code, 'mass_balance');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, tonnesPerTonne: 9 }] }).error.code, 'mass_balance');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, tonnesPerTonne: 'x' }] }).error.code, 'bad_input_ratio');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'guess' }] }).error.code, 'bad_input_kind');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'verified' }] }).error.code, 'bad_see');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'verified', see: 999 }] }).error.code, 'bad_see');
  assert.equal(actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, cn: '8703' }] }).error.code, 'not_a_cbam_good');
  assert.equal(actualRoute({ ...base, process: { fuels: [{ fuel: 'x', quantity: 1, unit: 't' }], outputT: 1 } }).error.code, 'unknown_fuel');
  const named = actualRoute({ ...base, inputs: [{ ...WIRE_ROD_DEFAULT, tonnesPerTonne: 'x' }] });
  assert.match(named.error.message, /Wire rod mill/);
  assert.equal(named.error.line, 0);
});

test('actual route: cement and fertilisers are refused with an explanation', () => {
  const r = actualRoute({ cn: '2523 29 00', country: 'India', year: 2026, process: PROCESS, inputs: [{ tonnesPerTonne: 1, kind: 'scrap' }] });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'unsupported_sector');
});

test('no result ever contains NaN or Infinity', () => {
  const results = [
    defaultRoute(BOLTS),
    actualRoute({ ...BOLTS, process: PROCESS, inputs: [WIRE_ROD_DEFAULT] }),
    compare({ ...BOLTS, process: PROCESS, inputs: [WIRE_ROD_DEFAULT] }),
    trajectory({ ...BOLTS, process: PROCESS, inputs: [WIRE_ROD_DEFAULT] }),
  ];
  for (const r of results) {
    assert.equal(r.ok, true);
    assert.ok(!/NaN|Infinity/.test(JSON.stringify(r)));
    JSON.stringify(r, (_k, v) => {
      if (typeof v === 'number') assert.ok(Number.isFinite(v));
      return v;
    });
  }
});

test('compare: saving now and potential saving', () => {
  const r = compare({ ...BOLTS, process: PROCESS, inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'estimate', see: 0.25, route: 'E' }] });
  assert.equal(r.ok, true);
  close(r.value.default.costPerTonneEur, 408.480072);
  close(r.value.declarable.costPerTonneEur, 297.8670996); // 3.618405 x 82.32
  close(r.value.potential.costPerTonneEur, 22.8752874);
  close(r.value.savingNow.perTonneEur, 110.6129724);
  close(r.value.savingNow.totalEur, 11061.29724);
  close(r.value.savingPotential.perTonneEur, 385.6047846);
  close(r.value.savingPotential.percent, 94.399901, 'percent');
});

test('compare: no potential scenario without estimates', () => {
  const r = compare({ ...BOLTS, process: PROCESS, inputs: [WIRE_ROD_DEFAULT] });
  assert.equal(r.value.potential, null);
  assert.equal(r.value.savingPotential, null);
});

test('compare: says so when the real number is worse than the default', () => {
  const r = compare({ ...BOLTS, process: { directEmissionsT: 9000, outputT: 1000 }, inputs: [WIRE_ROD_DEFAULT] });
  assert.equal(r.ok, true);
  assert.ok(r.value.savingNow.perTonneEur < 0);
  assert.ok(r.warnings.some((w) => /higher than the EU default/.test(w)));
});

test('trajectory: one row per year 2026-2034 with the factors used', () => {
  const t = trajectory({ ...BOLTS, process: PROCESS, inputs: [{ ...WIRE_ROD_DEFAULT, kind: 'verified', see: 0.25, sefa: 0.06435 }] });
  assert.equal(t.ok, true);
  assert.deepEqual(t.value.rows.map((r) => r.year), [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034]);
  close(t.value.rows[0].defaultCostPerTonneEur, 408.480072);
  close(t.value.rows[0].declarableCostPerTonneEur, 22.8752874);
  // 2034: no free allocation. default 5.72x1.3 = 7.436 ; actual 0.12 + 1.05x0.25 = 0.3825
  close(t.value.rows[8].defaultCostPerTonneEur, 7.436 * 82.32);
  close(t.value.rows[8].declarableCostPerTonneEur, 0.3825 * 82.32);
  // 2030: the supplier's reported free allocation is rescaled by 0.515 / 0.975
  const sefa2030 = 0.515 * 0.038 + 1.05 * (0.06435 / 0.975) * 0.515;
  close(t.value.rows[4].declarableCostPerTonneEur, (0.3825 - sefa2030) * 82.32);
  assert.equal(t.value.rows[4].preliminary, false);
  assert.equal(t.value.rows[5].preliminary, true);
  assert.match(t.value.assumption, /held at EUR 82.32/);
});
