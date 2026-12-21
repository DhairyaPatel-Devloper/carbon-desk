// The generated data must match the Commission's workbooks. These spot checks were read
// from the workbooks by hand (default values file of 10 Aug 2026, benchmarks file of 13 Feb 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOODS, COUNTRY_DEFAULTS, FALLBACK_DEFAULTS, DEFAULT_VALUES_SOURCE } from '../../src/data/default-values.mjs';
import { BENCHMARKS, BENCHMARKS_SOURCE } from '../../src/data/benchmarks.mjs';

test('default values: source is recorded with hash and legal basis', () => {
  assert.match(DEFAULT_VALUES_SOURCE.sha256, /^[0-9a-f]{64}$/);
  assert.match(DEFAULT_VALUES_SOURCE.legal_basis, /2026\/1740/);
  assert.equal(DEFAULT_VALUES_SOURCE.versions.at(-1).version, 2);
});

test('default values: India spot checks', () => {
  const india = COUNTRY_DEFAULTS.India;
  assert.deepEqual(india['7208'], [4.28, null, 4.28, '(C)']); // hot-rolled flat steel
  assert.deepEqual(india['731815'], [5.72, null, 5.72, '(C)']); // threaded screws and bolts
  assert.deepEqual(india['731816'], [5.14, null, 5.14, '(C)']); // nuts
  assert.deepEqual(india['7213'], [4.27, null, 4.27, '(C)']); // wire rod
  assert.deepEqual(india['7201'], [2.53, null, 2.53, '']); // pig iron
  assert.deepEqual(india['2523100090'], [1.39, 0.05, 1.44, '(A)']); // grey clinker: direct + indirect
});

test('default values: parent rows carry no value and are marked', () => {
  assert.equal(GOODS['7318'][3], true);
  assert.equal(COUNTRY_DEFAULTS.India['7318'], undefined);
  assert.equal(GOODS['731815'][3], false);
});

test('default values: every good has a sector', () => {
  const sectors = new Set(Object.values(GOODS).map((g) => g[2]));
  assert.deepEqual([...sectors].sort(), ['Aluminium', 'Cement', 'Fertilisers', 'Hydrogen', 'Iron and steel']);
});

test('default values: fallback (Annex IV) holds the highest value', () => {
  assert.deepEqual(FALLBACK_DEFAULTS['731815'], [8.23, '(C)']);
  for (const [country, table] of Object.entries(COUNTRY_DEFAULTS)) {
    const row = table['731815'];
    if (row) assert.ok(row[2] <= 8.23 + 1e-9, `${country} exceeds the Annex IV value`);
  }
});

test('default values: all numbers are finite and non-negative', () => {
  for (const table of Object.values(COUNTRY_DEFAULTS)) {
    for (const [direct, indirect, total] of Object.values(table)) {
      for (const v of [direct, indirect, total]) {
        if (v !== null) assert.ok(Number.isFinite(v) && v >= 0);
      }
    }
  }
});

test('benchmarks: source is recorded', () => {
  assert.match(BENCHMARKS_SOURCE.sha256, /^[0-9a-f]{64}$/);
  assert.match(BENCHMARKS_SOURCE.legal_basis, /2025\/2620/);
});

test('benchmarks: spot checks against Guidance No. 4, Table 2-3', () => {
  // Screws and bolts: process benchmark 0.038; whole-chain benchmark by steel route
  assert.deepEqual(BENCHMARKS['73181520'].a, [[0.038, '']]);
  assert.deepEqual(BENCHMARKS['73181520'].b, [[1.364, '(C)'], [0.475, '(D)'], [0.066, '(E)']]);
  // Stainless screws: year variants
  assert.deepEqual(BENCHMARKS['73181535'].b, [[1.154, '(1)'], [1.116, '(2)']]);
  // Semi-finished steel
  assert.deepEqual(BENCHMARKS['72071111'].a, [[0.188, '(C)'], [0.065, '(D)'], [0.065, '(E)']]);
  assert.deepEqual(BENCHMARKS['72071111'].b, [[1.364, '(C)'], [0.475, '(D)'], [0.066, '(E)']]);
  // Pig iron and agglomerated ore
  assert.deepEqual(BENCHMARKS['72011019'].a, [[1.089, '']]);
  assert.deepEqual(BENCHMARKS['72011019'].b, [[1.21, '']]);
  assert.deepEqual(BENCHMARKS['26011200'].a, [[0.086, '']]);
  // Ferro-manganese: year variants
  assert.deepEqual(BENCHMARKS['72021120'].a, [[1.361, '(1)'], [1.277, '(2)']]);
});
