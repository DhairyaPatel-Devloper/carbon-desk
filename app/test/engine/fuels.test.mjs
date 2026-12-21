import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuelEmissions, totalFuelEmissions, FUELS } from '../../src/engine/index.mjs';

test('one tonne of natural gas: 48.0 GJ x 56.1 t CO2/TJ = 2.6928 t CO2', () => {
  const r = fuelEmissions({ fuel: 'natural_gas', quantity: 1, unit: 't' });
  assert.equal(r.ok, true);
  assert.equal(r.value.energyGJ, 48);
  assert.equal(r.value.tCO2, 2.6928);
});

test('one tonne of diesel: 43.0 x 74.1 / 1000 = 3.1863 t CO2', () => {
  assert.equal(fuelEmissions({ fuel: 'diesel', quantity: 1, unit: 't' }).value.tCO2, 3.1863);
});

test('one tonne of coke: 28.2 x 107 / 1000 = 3.0174 t CO2', () => {
  assert.equal(fuelEmissions({ fuel: 'coke_oven_coke', quantity: 1, unit: 't' }).value.tCO2, 3.0174);
});

test('units: kg, GJ, MWh', () => {
  assert.equal(fuelEmissions({ fuel: 'natural_gas', quantity: 1000, unit: 'kg' }).value.tCO2, 2.6928);
  assert.equal(fuelEmissions({ fuel: 'natural_gas', quantity: 1000, unit: 'GJ' }).value.tCO2, 56.1);
  assert.equal(fuelEmissions({ fuel: 'natural_gas', quantity: 1000, unit: 'MWh' }).value.tCO2, 201.96);
});

test('volume units need the user\'s own conversion and report it', () => {
  const missing = fuelEmissions({ fuel: 'diesel', quantity: 1000, unit: 'L' });
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, 'conversion_needed');
  const given = fuelEmissions({ fuel: 'diesel', quantity: 1000, unit: 'L', kgPerUnit: 0.84 });
  assert.equal(given.ok, true);
  assert.deepEqual(given.value.userConversion, { kgPerUnit: 0.84, unit: 'L' });
  assert.equal(given.value.tCO2, 2.676492); // 840 kg x 43.0 x 74.1 / 1e6
});

test('refuses unknown fuels, bad units and bad quantities', () => {
  assert.equal(fuelEmissions({ fuel: 'unobtainium', quantity: 1, unit: 't' }).error.code, 'unknown_fuel');
  assert.equal(fuelEmissions({ fuel: 'diesel', quantity: 1, unit: 'gallon' }).error.code, 'bad_unit');
  assert.equal(fuelEmissions({ fuel: 'diesel', quantity: -1, unit: 't' }).error.code, 'bad_quantity');
  assert.equal(fuelEmissions({ fuel: 'diesel', quantity: 'abc', unit: 't' }).error.code, 'bad_quantity');
  assert.equal(fuelEmissions({ fuel: 'diesel', quantity: 1e12, unit: 't' }).error.code, 'quantity_too_large');
  assert.equal(fuelEmissions(undefined).error.code, 'unknown_fuel');
});

test('accepts numeric strings with a decimal comma', () => {
  assert.equal(fuelEmissions({ fuel: 'natural_gas', quantity: '1,5', unit: 't' }).value.tCO2, 4.0392);
});

test('total over several lines, and the failing line is named', () => {
  const total = totalFuelEmissions([
    { fuel: 'natural_gas', quantity: 10, unit: 't' },
    { fuel: 'diesel', quantity: 2, unit: 't' },
  ]);
  assert.equal(total.value.tCO2, 33.3006);
  const bad = totalFuelEmissions([{ fuel: 'natural_gas', quantity: 10, unit: 't' }, { fuel: 'x', quantity: 1, unit: 't' }]);
  assert.equal(bad.ok, false);
  assert.equal(bad.error.line, 1);
  assert.match(bad.error.message, /Fuel line 2/);
});

test('every fuel has positive factors', () => {
  for (const f of FUELS) {
    assert.ok(f.ef > 0 && f.ncv > 0, f.key);
  }
});
