// Golden tests: the engine must reproduce the European Commission's own worked examples.
//
// Sources (both published by DG TAXUD on 14 August 2026):
//   G5d = Guidance No. 5d, sector-specific guidance on iron and steel
//   G4  = Guidance No. 4, calculation of the free allocation adjustment
//
// The guidance prints results rounded to 3 decimals and rounds the input ratio (for example
// 20 000 / 17 000 is printed as 1,176), so results are compared with a tolerance of 0.002.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actualRoute, obligationPerTonne, benchmark, CBAM_FACTOR } from '../../src/engine/index.mjs';

const near = (actual, expected, tol = 0.002) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected} +/- ${tol}, got ${actual}`);

// G5d, "Example installation No. 3" (section 4, Tables 4-12 to 4-14, pages 52-54):
// a plant that buys steel rods and makes screws and nuts.
//   carbon steel rods      : SEE 1,567 t CO2/t ; 20 000 t used for 17 000 t of product
//   high alloy steel rods  : SEE 1,783 t CO2/t ; 10 000 t used for  8 200 t of product
//   natural gas            : 3,5 GJ per tonne of product, emission factor 56,1 t CO2/TJ
// The example assumes import in 2027 (CBAM factor 95%, CSCF 1).
const YEAR = 2027;
const FACTOR = CBAM_FACTOR[YEAR]; // 0.95

test('G5d example 3, carbon steel screws: SEE 2,039 (Table 4-13)', () => {
  const r = actualRoute({
    cn: '7318 12 90',
    year: YEAR,
    process: { fuels: [{ fuel: 'natural_gas', quantity: 3.5 * 17000, unit: 'GJ' }], outputT: 17000 },
    // Table 4-14: the supplier's free allocation figure before the year factor is 1,242
    inputs: [{ name: 'Carbon steel rods', cn: '7213', tonnesPerTonne: 20000 / 17000, kind: 'verified', see: 1.567, sefa: FACTOR * 1.242 }],
  });
  assert.equal(r.ok, true);
  near(r.value.process.see, 0.196); //                     direct emissions (natural gas)
  near(r.value.inputs[0].seeContribution, 1.843); //       precursor: carbon steel
  near(r.value.see, 2.039); //                             total SEE
  assert.equal(r.value.process.benchmark.value, 0.038); // BMg* Col. A, CN 7318 12 90
});

test('G5d example 3, carbon steel screws: free allocation 1,499 before the year factor (Table 4-14)', () => {
  const r = actualRoute({
    cn: '7318 12 90',
    year: YEAR,
    process: { fuels: [{ fuel: 'natural_gas', quantity: 3.5 * 17000, unit: 'GJ' }], outputT: 17000 },
    inputs: [{ name: 'Carbon steel rods', cn: '7213', tonnesPerTonne: 20000 / 17000, kind: 'verified', see: 1.567, sefa: FACTOR * 1.242 }],
  });
  near(r.value.sefa / FACTOR, 1.499);
  near(r.value.sefa, 0.95 * 1.499);
  // "Only for comparison": the default benchmark from Column B is 1,364, route (C)
  const b = benchmark('7318 12 90', 'B', { year: YEAR, letters: ['C'] });
  assert.equal(b.value.value, 1.364);
});

test('G5d example 3, stainless steel screws: SEE 2,371 and free allocation 1,159 (Tables 4-13, 4-14)', () => {
  const r = actualRoute({
    cn: '7318 12 10',
    year: YEAR,
    process: { fuels: [{ fuel: 'natural_gas', quantity: 3.5 * 8200, unit: 'GJ' }], outputT: 8200 },
    inputs: [{ name: 'Stainless steel rods', cn: '7222 11', tonnesPerTonne: 10000 / 8200, kind: 'verified', see: 1.783, sefa: FACTOR * 0.919 }],
  });
  assert.equal(r.ok, true, JSON.stringify(r.error));
  near(r.value.inputs[0].seeContribution, 2.175);
  near(r.value.see, 2.371);
  near(r.value.sefa / FACTOR, 1.159);
  // Column B for stainless screws is year dependent: 1,154 for 2026-27
  assert.equal(benchmark('7318 12 10', 'B', { year: YEAR }).value.value, 1.154);
});

test('G5d Tables 4-6 and 4-11: benchmark look-ups used in the examples', () => {
  const colA = (cn, route) => benchmark(cn, 'A', { year: 2026, route }).value.value;
  const colB = (cn, route) => benchmark(cn, 'B', { year: 2026, route }).value.value;
  assert.equal(colA('2601 12 00'), 0.086); // sinter
  assert.equal(colA('7201 10 19'), 1.089); // pig iron
  assert.equal(colB('7201 10 19'), 1.21);
  assert.equal(colA('7207 11 11', 'C'), 0.188); // crude steel, blast furnace route
  assert.equal(colB('7207 11 11', 'C'), 1.364);
  assert.equal(colA('7208 10 00'), 0.044); // sheets
  assert.equal(colB('7208 10 00', 'C'), 1.37);
  assert.equal(colA('7213 10 00'), 0.038); // bars
  assert.equal(colB('7213 10 00', 'C'), 1.364);
  assert.equal(colA('7302 10 10'), 0.057); // rails
  assert.equal(colB('7302 10 10', 'C'), 1.383);
  assert.equal(colA('7218 91 10'), 0.128); // stainless crude steel
  assert.equal(colB('7218 91 10'), 1.189);
  assert.equal(colA('7304 11 00'), 0.057); // stainless pipes
  assert.equal(colB('7304 11 00'), 1.173);
  assert.equal(colA('7202 60 00'), 2.39); // FeNi
  assert.equal(colA('7202 41 10'), 1.142); // FeCr
  assert.equal(colA('7202 11 20'), 1.361); // FeMn
});

test('G5d Table 4-6 note: rails in 2027, 0,95 x 1,00 x 1,261 = 1,198', () => {
  const r = obligationPerTonne({ see: 2, benchmarkValue: 1.261, year: 2027 });
  near(r.value.sefa, 1.198, 0.0005);
});

test('G5d Table 4-11 note: stainless pipes in 2027, 0,95 x 1,00 x 0,867 = 0,824', () => {
  near(obligationPerTonne({ see: 2, benchmarkValue: 0.867, year: 2027 }).value.sefa, 0.824, 0.0005);
});

test('G4 Figure 2-1: emissions 1,5 and benchmark 1,1', () => {
  // 2026: 1.5 - 0.975 x 1.1 = 0.4275 ; 2030: 1.5 - 0.515 x 1.1 = 0.9335 ; 2034: all 1.5 are charged
  near(obligationPerTonne({ see: 1.5, benchmarkValue: 1.1, year: 2026 }).value.certificatesPerTonne, 0.4275, 1e-6);
  near(obligationPerTonne({ see: 1.5, benchmarkValue: 1.1, year: 2030 }).value.certificatesPerTonne, 0.9335, 1e-6);
  near(obligationPerTonne({ see: 1.5, benchmarkValue: 1.1, year: 2034 }).value.certificatesPerTonne, 1.5, 1e-6);
});

test('G4 Table 2-1: CBAM factor by year', () => {
  assert.deepEqual(CBAM_FACTOR, { 2026: 0.975, 2027: 0.95, 2028: 0.9, 2029: 0.775, 2030: 0.515, 2031: 0.39, 2032: 0.265, 2033: 0.14, 2034: 0 });
});

test('obligationPerTonne refuses bad input', () => {
  assert.equal(obligationPerTonne({ see: -1, benchmarkValue: 1, year: 2026 }).error.code, 'bad_see');
  assert.equal(obligationPerTonne({ see: 1, benchmarkValue: 'x', year: 2026 }).error.code, 'bad_benchmark');
  assert.equal(obligationPerTonne({ see: 1, benchmarkValue: 1, year: 1999 }).error.code, 'bad_year');
});
