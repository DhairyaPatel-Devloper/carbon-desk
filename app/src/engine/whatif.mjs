// "What if" actions: which single step would cut the buyer's carbon cost most.
// Nothing here invents a supplier's number. An action either uses a figure that was
// entered (for example a supplier's unverified estimate) or is listed as "needs a number"
// together with the amount that is at stake.

import { FUEL_BY_KEY } from './constants.mjs';
import { compare } from './calculate.mjs';
import { ok, r6 } from './result.mjs';

const FUEL_CUT_SHARE = 0.1; // "what if this fuel use fell by 10%"

export function whatIf(input) {
  const base = compare(input);
  if (!base.ok) return base;
  const now = base.value.declarable;
  const price = now.priceEur;
  const actions = [];

  const saving = (other) => r6(now.costPerTonneEur - other.costPerTonneEur);
  const savingTotal = (other) => (now.quantityT === null ? null : r6(now.costEur - other.costEur));
  const total = (perTonne) => (now.quantityT === null ? null : r6(perTonne * now.quantityT));

  // 1. Supplier data
  (input.inputs || []).forEach((raw, i) => {
    const resolved = now.inputs[i];
    if (!resolved || !resolved.usedDefault) return;
    const name = raw.name || resolved.cn || `Input ${i + 1}`;
    if (raw.kind === 'estimate') {
      const changed = compare({ ...input, inputs: input.inputs.map((x, j) => (j === i ? { ...x, kind: 'verified' } : x)) });
      if (changed.ok) {
        const perTonne = saving(changed.value.declarable);
        actions.push({
          id: `verify-input-${i}`,
          type: 'verify_supplier',
          title: `Get ${name}'s figure verified`,
          detail: `${name} reported ${raw.see} t CO2e per tonne, but it is not verified, so the EU default applies today.`,
          evidence: 'A verification report from an accredited verifier for the supplier\'s installation and year.',
          status: 'calculated',
          savingPerTonneEur: perTonne,
          savingTotalEur: savingTotal(changed.value.declarable),
          inputIndex: i,
        });
      }
    } else {
      // No number from the supplier. Show what is at stake: the certificates this input causes today.
      const atStake = r6(Math.max(0, resolved.seeContribution - resolved.sefaContribution) * price);
      actions.push({
        id: `ask-input-${i}`,
        type: 'ask_supplier',
        title: `Ask ${name} for verified emissions data`,
        detail: `No data from ${name}, so the EU default applies. This input causes up to EUR ${atStake.toFixed(2)} per tonne of product today.`,
        evidence: 'The supplier\'s emissions per tonne and a verification report.',
        status: 'needs_number',
        atStakePerTonneEur: atStake,
        atStakeTotalEur: total(atStake),
        inputIndex: i,
      });
    }
  });

  // 2. Own fuel use
  const fuels = Array.isArray(input.process?.fuels) ? input.process.fuels : null;
  if (fuels) {
    fuels.forEach((line, i) => {
      const fuel = Object.hasOwn(FUEL_BY_KEY, line.fuel) ? FUEL_BY_KEY[line.fuel] : undefined;
      if (!fuel) return;
      const cut = compare({
        ...input,
        process: { ...input.process, fuels: fuels.map((x, j) => (j === i ? { ...x, quantity: Number(x.quantity) * (1 - FUEL_CUT_SHARE) } : x)) },
      });
      if (cut.ok) {
        const perTonne = saving(cut.value.declarable);
        if (perTonne > 0) {
          actions.push({
            id: `cut-fuel-${i}`,
            type: 'cut_fuel',
            title: `Use ${Math.round(FUEL_CUT_SHARE * 100)}% less ${fuel.name.toLowerCase()}`,
            detail: 'For example through furnace insulation, heat recovery or better scheduling.',
            evidence: 'Fuel bills for the period after the change.',
            status: 'calculated',
            savingPerTonneEur: perTonne,
            savingTotalEur: savingTotal(cut.value.declarable),
            fuelIndex: i,
          });
        }
      }
      // Switch to natural gas at the same energy, when the current fuel is more carbon intensive.
      const gas = FUEL_BY_KEY.natural_gas;
      if (fuel.key !== gas.key && fuel.ef > gas.ef) {
        const unit = line.unit;
        const energyUnit = unit === 'GJ' || unit === 'MWh';
        const sameEnergy = compare({
          ...input,
          process: {
            ...input.process,
            fuels: fuels.map((x, j) => {
              if (j !== i) return x;
              if (energyUnit) return { ...x, fuel: gas.key };
              // convert the mass to the mass of gas with the same energy content
              const tonnes = unit === 't' ? Number(x.quantity) : unit === 'kg' ? Number(x.quantity) / 1000 : (Number(x.quantity) * Number(x.kgPerUnit)) / 1000;
              return { fuel: gas.key, quantity: (tonnes * fuel.ncv) / gas.ncv, unit: 't' };
            }),
          },
        });
        if (sameEnergy.ok) {
          const perTonne = saving(sameEnergy.value.declarable);
          if (perTonne > 0) {
            actions.push({
              id: `switch-fuel-${i}`,
              type: 'switch_fuel',
              title: `Switch ${fuel.name.toLowerCase()} to natural gas`,
              detail: 'Same heat, lower emission factor in the official table.',
              evidence: 'Gas bills and the furnace conversion record.',
              status: 'calculated',
              savingPerTonneEur: perTonne,
              savingTotalEur: savingTotal(sameEnergy.value.declarable),
              fuelIndex: i,
            });
          }
        }
      }
    });
  }

  // Biggest lever first. A calculated saving and an amount at stake are both euro per tonne,
  // and each action says which of the two it is, so they can share one list.
  const weight = (x) => (x.status === 'calculated' ? x.savingPerTonneEur : x.atStakePerTonneEur ?? 0);
  actions.sort((a, b) => {
    if (weight(a) !== weight(b)) return weight(b) - weight(a);
    return a.id < b.id ? -1 : 1;
  });

  return ok({ base: base.value, actions }, base.warnings);
}
