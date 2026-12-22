// Turns what has been collected for a request into the numbers the screens show.
// All arithmetic is done by the engine; this file only maps stored data to engine input.

import { defaultRoute, trajectory } from '../engine/calculate.mjs';
import { whatIf } from '../engine/whatif.mjs';

// A supplier's figure counts as verified only when the supplier says it is verified,
// a proof file is attached and the exporter has accepted it.
export function inputKind(task) {
  const d = task?.data;
  if (!d || d.answer !== 'number') return 'default';
  return d.verified === true && task.status === 'accepted' && (task.proofs || []).some((x) => !x.stale) ? 'verified' : 'estimate';
}

export function engineInput(settings, request, tasks) {
  const fuel = tasks.find((x) => x.kind === 'fuel');
  const production = tasks.find((x) => x.kind === 'production');
  const missing = [];
  if (!fuel?.data) missing.push({ taskId: fuel?.id || null, kind: 'fuel', what: 'Fuel burned in the factory during the year' });
  if (!production?.data) missing.push({ taskId: production?.id || null, kind: 'production', what: 'Tonnes of the product made in the same year' });

  const inputs = (request.product.inputs || []).map((input) => {
    const base = { name: input.supplierName ? `${input.supplierName} (${input.name})` : input.name, cn: input.cn, country: input.country, tonnesPerTonne: input.tonnesPerTonne };
    if (input.source === 'scrap') return { ...base, kind: 'scrap' };
    if (input.source === 'eu') return { ...base, kind: 'eu' };
    const task = tasks.find((x) => x.kind === 'supplier' && x.inputId === input.id);
    const kind = inputKind(task);
    if (kind === 'default') return { ...base, kind };
    // What a supplier typed may only change the number once it is verified and accepted. Until then
    // the EU default applies for the country this supplier is registered in, whatever the form says.
    const country = kind === 'verified' ? task.data.country || input.country : input.country;
    return { ...base, country, kind, see: task.data.see, route: task.data.route || undefined };
  });

  return {
    missing,
    input: {
      cn: request.product.cn,
      country: request.country || settings.country,
      year: request.year,
      quantityT: request.quantityT,
      priceEur: (request.priceEur !== undefined ? request.priceEur : settings.priceEur) ?? undefined,
      process: { fuels: fuel?.data?.fuels || [], outputT: production?.data?.outputT, verified: fuel?.data?.verified === true && production?.data?.outputT !== undefined && fuel.data.verifiedOutputT === production.data.outputT },
      inputs,
    },
  };
}

export function computeResult(settings, request, tasks) {
  const base = defaultRoute({
    cn: request.product.cn,
    country: request.country || settings.country,
    year: request.year,
    quantityT: request.quantityT,
    priceEur: (request.priceEur !== undefined ? request.priceEur : settings.priceEur) ?? undefined,
  });
  if (!base.ok) return { ready: false, error: base.error };
  const out = { ready: false, default: base.value, warnings: base.warnings, missing: [] };

  if (!request.product.actualSupported) {
    return { ...out, defaultOnly: true };
  }
  const { input, missing } = engineInput(settings, request, tasks);
  if (missing.length) return { ...out, missing };

  const what = whatIf(input);
  if (!what.ok) return { ...out, error: what.error };
  const path = trajectory(input);
  // When a supplier already sent a figure with a verification report, the next step is the
  // exporter's own check, not another round with the supplier. Say so.
  const supplierInputs = (request.product.inputs || []).map((x, index) => ({ ...x, index }));
  for (const action of what.value.actions) {
    if (action.type !== 'verify_supplier') continue;
    const productInput = supplierInputs.find((x) => x.index === action.inputIndex);
    const task = tasks.find((x) => x.kind === 'supplier' && x.inputId === productInput?.id);
    if (task?.status === 'submitted' && task.data?.verified === true && (task.proofs || []).some((x) => !x.stale)) {
      action.title = `Check and accept ${task.supplierName}'s figure`;
      action.detail = `${task.supplierName} sent ${task.data.see} t CO2e per tonne with a verification report. It replaces the EU default once someone on your team has checked the report and accepted it.`;
      action.evidence = 'The verification report already attached to the Jira task.';
      action.awaitingAcceptance = true;
    }
  }
  return {
    ready: true,
    default: what.value.base.default,
    declarable: what.value.base.declarable,
    potential: what.value.base.potential,
    // true only when the factory's own data is verified: then "declarable" is what the buyer can declare today
    countsToday: what.value.base.countsToday,
    savingNow: what.value.base.savingNow,
    savingPotential: what.value.base.savingPotential,
    actions: what.value.actions,
    trajectory: path.ok ? path.value : null,
    warnings: what.warnings,
    missing: [],
  };
}

// The few numbers a list row needs.
export function summarise(result) {
  if (!result || result.error || !result.default) return { ready: false, error: result?.error?.message || null };
  return {
    ready: result.ready,
    defaultCostEur: result.default.costEur,
    defaultCostPerTonneEur: result.default.costPerTonneEur,
    nowCostEur: result.ready ? result.declarable.costEur : null,
    nowCostPerTonneEur: result.ready ? result.declarable.costPerTonneEur : null,
    savingNowEur: result.ready ? result.savingNow.totalEur : null,
    potentialCostEur: result.ready && result.potential ? result.potential.costEur : null,
    savingPotentialEur: result.ready && result.savingPotential ? result.savingPotential.totalEur : null,
    verified: result.ready ? result.declarable.verified : false,
  };
}
