// Turns what has been collected for a request into the numbers the screens show.
// All arithmetic is done by the engine; this file only maps stored data to engine input.

import { defaultRoute, trajectory } from '../engine/calculate.mjs';
import { whatIf } from '../engine/whatif.mjs';

// A supplier's figure counts as verified only when the supplier says it is verified,
// a proof file is attached and the exporter has accepted it.
export function inputKind(task) {
  const d = task?.data;
  if (!d || d.answer !== 'number') return 'default';
  return d.verified === true && task.status === 'accepted' && (task.proofs || []).length > 0 ? 'verified' : 'estimate';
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
    return { ...base, country: task.data.country || input.country, kind, see: task.data.see, route: task.data.route || undefined };
  });

  return {
    missing,
    input: {
      cn: request.product.cn,
      country: settings.country,
      year: request.year,
      quantityT: request.quantityT,
      priceEur: settings.priceEur ?? undefined,
      process: { fuels: fuel?.data?.fuels || [], outputT: production?.data?.outputT, verified: fuel?.data?.verified === true && production?.data !== undefined },
      inputs,
    },
  };
}

export function computeResult(settings, request, tasks) {
  const base = defaultRoute({
    cn: request.product.cn,
    country: settings.country,
    year: request.year,
    quantityT: request.quantityT,
    priceEur: settings.priceEur ?? undefined,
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
  return {
    ready: true,
    default: what.value.base.default,
    declarable: what.value.base.declarable,
    potential: what.value.base.potential,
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
