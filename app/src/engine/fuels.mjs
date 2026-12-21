// Direct emissions from burning fuels, using the official standard factors.
// Formula (Methodology Act, Annex II, calculation-based method with standard factors):
//   emissions [t CO2] = fuel [t] x net calorific value [GJ/t] x emission factor [t CO2/TJ] / 1000

import { FUEL_BY_KEY, FUEL_UNITS, GJ_PER_MWH } from './constants.mjs';
import { ok, fail, r6, toNumber } from './result.mjs';

// A single fuel line may not exceed this. It only exists to catch typing mistakes
// (kilograms entered as tonnes and so on); it is not a physical limit.
const MAX_ENERGY_GJ_PER_LINE = 5e7;

/**
 * One fuel entry -> tonnes of CO2.
 * entry: { fuel, quantity, unit, kgPerUnit? }
 *   kgPerUnit is required for volume units (L, m3) and is the user's own conversion,
 *   taken from their supplier's bill or data sheet. It is reported back as "user value".
 */
export function fuelEmissions(entry) {
  const fuel = typeof entry?.fuel === 'string' && Object.hasOwn(FUEL_BY_KEY, entry.fuel) ? FUEL_BY_KEY[entry.fuel] : undefined;
  if (!fuel) {
    return fail('unknown_fuel', 'Choose a fuel from the official list.', { field: 'fuel' });
  }
  const quantity = toNumber(entry.quantity);
  if (quantity === null || quantity < 0) {
    return fail('bad_quantity', 'Enter the fuel quantity as a number that is zero or more.', { field: 'quantity' });
  }
  const unit = entry.unit;
  if (!FUEL_UNITS.includes(unit)) {
    return fail('bad_unit', `Choose a unit: ${FUEL_UNITS.join(', ')}.`, { field: 'unit' });
  }

  let energyGJ;
  let userConversion = null;
  if (unit === 't') energyGJ = quantity * fuel.ncv;
  else if (unit === 'kg') energyGJ = (quantity / 1000) * fuel.ncv;
  else if (unit === 'GJ') energyGJ = quantity;
  else if (unit === 'MWh') energyGJ = quantity * GJ_PER_MWH;
  else {
    const kgPerUnit = toNumber(entry.kgPerUnit);
    if (kgPerUnit === null || kgPerUnit <= 0) {
      return fail(
        'conversion_needed',
        `The official table has no density for ${fuel.name}. Enter how many kilograms one ${unit === 'L' ? 'litre' : 'cubic metre'} weighs, from your supplier's bill or data sheet.`,
        { field: 'kgPerUnit' }
      );
    }
    userConversion = { kgPerUnit, unit };
    energyGJ = ((quantity * kgPerUnit) / 1000) * fuel.ncv;
  }

  if (energyGJ > MAX_ENERGY_GJ_PER_LINE) {
    return fail('quantity_too_large', 'This quantity looks too large. Check the number and the unit.', { field: 'quantity' });
  }

  const tCO2 = (energyGJ * fuel.ef) / 1000;
  return ok({
    fuel: fuel.key,
    fuelName: fuel.name,
    quantity,
    unit,
    energyGJ: r6(energyGJ),
    emissionFactor: fuel.ef,
    netCalorificValue: fuel.ncv,
    userConversion,
    tCO2: r6(tCO2),
  });
}

/** Sum a list of fuel entries. Stops at the first invalid line and says which one. */
export function totalFuelEmissions(entries) {
  if (!Array.isArray(entries)) return fail('bad_input', 'Fuel entries must be a list.', { field: 'fuels' });
  const lines = [];
  let total = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const res = fuelEmissions(entries[i]);
    if (!res.ok) return fail(res.error.code, `Fuel line ${i + 1}: ${res.error.message}`, { field: res.error.field, line: i });
    lines.push(res.value);
    total += res.value.tCO2;
  }
  return ok({ lines, tCO2: r6(total) });
}
