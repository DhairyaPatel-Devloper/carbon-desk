// The two ways the EU prices the carbon in a good, and the comparison between them.
//
// Default route (the importer has no verified data from the producer):
//   SEE   = default value x (1 + mark-up)                      Guidance No. 3, default values
//   SEFA  = CBAM factor x CSCF x benchmark (Column B)          Guidance No. 4, Equation (6)
//
// Actual route (the producer reports its own data):
//   SEE   = own direct emissions per tonne + sum(m_i x SEE_i)  Methodology Act, Annex II, point E
//   SEFA  = CBAM factor x CSCF x benchmark (Column A)
//           + sum(m_i x SEFA_i)                                Guidance No. 4, Equations (2) and (4)
//   An input i uses its producer's verified values, or the default value with mark-up and the
//   Column B benchmark when no verification report is available.
//
// Both routes:
//   certificates per tonne = max(0, SEE - SEFA)                Guidance No. 4, section 2.1
//   cost per tonne         = certificates per tonne x certificate price
//
// SEE  = specific embedded emissions, SEFA = specific embedded free allocation,
// both in tonnes CO2e per tonne of good. m_i = tonnes of input i per tonne of good.

import {
  CBAM_FACTOR,
  CSCF,
  DIRECT_ONLY_SECTORS,
  FIRST_YEAR,
  LAST_YEAR,
  LATEST_PUBLISHED_PRICE,
  markupFor,
} from './constants.mjs';
import { benchmark, defaultValue, findGood, formatCn, routeLetters, cnDigits } from './catalogue.mjs';
import { totalFuelEmissions } from './fuels.mjs';
import { ok, fail, r6, toNumber } from './result.mjs';

// Tonnes of metal inputs per tonne of product outside this band are almost always a typing
// mistake (yield losses in forging, machining or casting stay well inside it).
const MIN_INPUT_PER_TONNE = 0.5;
const MAX_INPUT_PER_TONNE = 3;
// Verified values above this are refused as implausible (the highest default in the EU
// tables is far below it).
const MAX_SEE = 60;

function checkYear(year) {
  const y = toNumber(year);
  if (y === null || !Number.isInteger(y) || y < FIRST_YEAR || y > LAST_YEAR) {
    return fail('bad_year', `Choose a year from ${FIRST_YEAR} to ${LAST_YEAR}.`, { field: 'year' });
  }
  return ok(y);
}

function priceOrDefault(priceEur) {
  if (priceEur === undefined || priceEur === null || priceEur === '') {
    return ok({ eur: LATEST_PUBLISHED_PRICE.eur, basis: `latest published price (${LATEST_PUBLISHED_PRICE.period})` });
  }
  const p = toNumber(priceEur);
  if (p === null || p < 0 || p > 1000) {
    return fail('bad_price', 'Enter the certificate price in euro per tonne CO2e (0 to 1000).', { field: 'priceEur' });
  }
  return ok({ eur: p, basis: 'price entered by the user' });
}

function quantityOrOne(quantityT) {
  if (quantityT === undefined || quantityT === null || quantityT === '') return ok(null);
  const q = toNumber(quantityT);
  if (q === null || q < 0 || q > 1e7) {
    return fail('bad_quantity', 'Enter the shipment size in tonnes as a number that is zero or more.', { field: 'quantityT' });
  }
  return ok(q);
}

function freeAllocationFactors(year, cscfOverride) {
  const cscf = cscfOverride === undefined || cscfOverride === null ? CSCF[year].value : cscfOverride;
  return { cbamFactor: CBAM_FACTOR[year], cscf, cscfPreliminary: CSCF[year].preliminary && (cscfOverride === undefined || cscfOverride === null) };
}

function money({ certificatesPerTonne, price, quantityT }) {
  const costPerTonne = certificatesPerTonne * price.eur;
  return {
    priceEur: price.eur,
    priceBasis: price.basis,
    costPerTonneEur: r6(costPerTonne),
    quantityT,
    certificates: quantityT === null ? null : r6(certificatesPerTonne * quantityT),
    costEur: quantityT === null ? null : r6(costPerTonne * quantityT),
  };
}

/**
 * The core rule on its own: certificates per tonne for given emissions and benchmark.
 * certificates = max(0, SEE - CBAM factor x CSCF x benchmark)
 */
export function obligationPerTonne({ see, benchmarkValue, year, cscf }) {
  const y = checkYear(year);
  if (!y.ok) return y;
  const e = toNumber(see);
  const b = toNumber(benchmarkValue);
  if (e === null || e < 0) return fail('bad_see', 'Emissions per tonne must be a number that is zero or more.', { field: 'see' });
  if (b === null || b < 0) return fail('bad_benchmark', 'The benchmark must be a number that is zero or more.', { field: 'benchmarkValue' });
  const f = freeAllocationFactors(y.value, cscf);
  const sefa = f.cbamFactor * f.cscf * b;
  return ok({ year: y.value, see: r6(e), sefa: r6(sefa), certificatesPerTonne: r6(Math.max(0, e - sefa)) });
}

/**
 * What the importer pays when the producer gives no verified data.
 * input: { cn, country, year, quantityT?, priceEur?, cscf?, route? }
 */
export function defaultRoute(input) {
  const year = checkYear(input?.year);
  if (!year.ok) return year;
  const price = priceOrDefault(input.priceEur);
  if (!price.ok) return price;
  const quantity = quantityOrOne(input.quantityT);
  if (!quantity.ok) return quantity;

  const dv = defaultValue(input.country, input.cn, 'good');
  if (!dv.ok) return dv;
  const { good } = dv.value;

  const markup = markupFor(good.sector, year.value);
  const see = dv.value.total * (1 + markup);

  const letters = routeLetters(dv.value.routeMarker);
  const bm = benchmark(input.cn, 'B', { year: year.value, letters, route: input.route });
  if (!bm.ok) return bm;

  const f = freeAllocationFactors(year.value, input.cscf);
  const sefa = f.cbamFactor * f.cscf * bm.value.value;
  const certificatesPerTonne = Math.max(0, see - sefa);

  const warnings = [];
  if (dv.value.source !== 'country') {
    warnings.push(
      dv.value.source === 'other_countries'
        ? 'No table for this country: the value for "other countries and territories" was used.'
        : 'No value for this country and good: the highest default value (Annex IV) was used.'
    );
  }
  if (f.cscfPreliminary) warnings.push(`The correction factor for ${year.value} is not published yet; 1.0 is preliminary.`);
  if (year.value > 2030 && /\([12]\)/.test(bm.value.marker)) {
    warnings.push('Benchmarks beyond 2030 are not published yet; the 2028-30 value was used.');
  }

  return ok(
    {
      route: 'default',
      good: { cn: formatCn(cnDigits(input.cn)), description: good.description, sector: good.sector },
      country: dv.value.country,
      year: year.value,
      defaultValue: { value: dv.value.total, source: dv.value.source, matchedCn: dv.value.matchedCn, routeMarker: dv.value.routeMarker },
      markup,
      see: r6(see),
      benchmark: { value: bm.value.value, column: 'B', marker: bm.value.marker, routeLabel: bm.value.routeLabel },
      cbamFactor: f.cbamFactor,
      cscf: f.cscf,
      sefa: r6(sefa),
      certificatesPerTonne: r6(certificatesPerTonne),
      ...money({ certificatesPerTonne, price: price.value, quantityT: quantity.value }),
    },
    warnings
  );
}

// Works out the emissions and free allocation one input brings into the good.
// mode 'declarable' : only verified values count as actual; everything else falls back to defaults.
// mode 'potential'  : unverified estimates are used as if they had been verified.
function resolveInput(raw, index, { year, cscf, mode }) {
  const label = raw?.name ? `"${raw.name}"` : `Input ${index + 1}`;
  const m = toNumber(raw?.tonnesPerTonne);
  if (m === null || m < 0 || m > 20) {
    return fail('bad_input_ratio', `${label}: enter the tonnes of this input used per tonne of product.`, { field: 'tonnesPerTonne', line: index });
  }
  const kind = raw.kind;
  const base = { name: raw.name || null, cn: raw.cn ? formatCn(cnDigits(raw.cn)) : null, tonnesPerTonne: m, kind };

  if (kind === 'scrap' || kind === 'eu') {
    // Scrap is not a CBAM good; precursors made in the EU (or an exempt country) count as zero.
    return ok({ ...base, basis: kind === 'scrap' ? 'scrap: not a CBAM good, counts as zero' : 'made in the EU or an exempt country: counts as zero', see: 0, sefa: 0, usedDefault: false, verified: true });
  }
  if (!['verified', 'estimate', 'default'].includes(kind)) {
    return fail('bad_input_kind', `${label}: choose how this input is documented (verified, estimate, default, scrap or EU-made).`, { field: 'kind', line: index });
  }

  const found = findGood(raw.cn);
  if (!found.ok) return fail(found.error.code, `${label}: ${found.error.message}`, { field: 'cn', line: index, options: found.error.options });
  if (!DIRECT_ONLY_SECTORS.includes(found.value.sector)) {
    return fail('unsupported_input', `${label}: inputs from the ${found.value.sector} sector also count electricity emissions, which this version does not calculate.`, { field: 'cn', line: index });
  }

  const f = freeAllocationFactors(year, cscf);
  const useActual = kind === 'verified' || (kind === 'estimate' && mode === 'potential');

  if (useActual) {
    const see = toNumber(raw.see);
    if (see === null || see < 0 || see > MAX_SEE) {
      return fail('bad_see', `${label}: enter the supplier's emissions in tonnes CO2e per tonne (0 to ${MAX_SEE}).`, { field: 'see', line: index });
    }
    let sefa = toNumber(raw.sefa);
    let sefaBasis = 'from the supplier\'s report';
    let caution = null;
    if (sefa === null) {
      // The supplier gave emissions but not the free allocation figure. Use the Column B
      // benchmark for the route the supplier declared and say so.
      const dv = defaultValue(raw.country, raw.cn, 'precursor');
      const letters = raw.route ? [raw.route] : dv.ok ? routeLetters(dv.value.routeMarker) : [];
      const bm = benchmark(raw.cn, 'B', { year, letters, route: raw.route });
      if (!bm.ok) return fail(bm.error.code, `${label}: ${bm.error.message}`, { field: bm.error.field, line: index, options: bm.error.options });
      sefa = f.cbamFactor * f.cscf * bm.value.value;
      sefaBasis = `not in the supplier's report; calculated from the Column B benchmark ${bm.value.marker || ''}`.trim();
      // A figure far below the benchmark of the chosen route usually means the wrong route was picked
      // (for example a scrap-furnace figure with the blast-furnace benchmark), which would overstate
      // the free allocation. Say so instead of quietly showing a very low cost.
      if (see < 0.5 * bm.value.value) {
        caution = `${label}: ${r6(see)} t CO2e per tonne is very low for the route "${bm.value.routeLabel || bm.value.marker || 'assumed by the EU default'}" (benchmark ${bm.value.value}). Check the production route with the supplier.`;
      }
    } else if (sefa < 0 || sefa > MAX_SEE) {
      return fail('bad_sefa', `${label}: the free allocation value must be between 0 and ${MAX_SEE}.`, { field: 'sefa', line: index });
    }
    return ok({
      ...base,
      basis: kind === 'verified' ? 'verified value from the supplier' : 'supplier estimate, not yet verified',
      see: r6(see),
      sefa: r6(sefa),
      sefaBasis,
      caution,
      usedDefault: false,
      verified: kind === 'verified',
    });
  }

  // Fall back to the default value with mark-up and the Column B benchmark.
  const dv = defaultValue(raw.country, raw.cn, 'precursor');
  if (!dv.ok) return fail(dv.error.code, `${label}: ${dv.error.message}`, { field: 'cn', line: index });
  const markup = markupFor(dv.value.good.sector, year);
  const see = dv.value.total * (1 + markup);
  const bm = benchmark(raw.cn, 'B', { year, letters: routeLetters(dv.value.routeMarker) });
  if (!bm.ok) return fail(bm.error.code, `${label}: ${bm.error.message}`, { field: bm.error.field, line: index, options: bm.error.options });
  const sefa = f.cbamFactor * f.cscf * bm.value.value;
  return ok({
    ...base,
    basis:
      kind === 'estimate'
        ? 'supplier estimate is not verified, so the EU default value applies'
        : 'no supplier data, so the EU default value applies',
    defaultValue: { value: dv.value.total, source: dv.value.source, matchedCn: dv.value.matchedCn, routeMarker: dv.value.routeMarker, markup },
    benchmark: { value: bm.value.value, column: 'B', marker: bm.value.marker },
    see: r6(see),
    sefa: r6(sefa),
    sefaBasis: `Column B benchmark ${bm.value.marker || ''}`.trim(),
    caution:
      dv.value.source === 'country'
        ? null
        : dv.value.source === 'other_countries'
          ? `${label}: the EU table has no value for this material from ${raw.country || 'that country'}, so the value for "other countries and territories" was used.`
          : `${label}: the country of origin is not known, so the highest default value (Annex IV) was used.`,
    usedDefault: true,
    verified: false,
  });
}

/**
 * The producer's own number for a good made from bought metal.
 * input: {
 *   cn, year, quantityT?, priceEur?, cscf?, route?,
 *   process: { directEmissionsT | fuels: [...], outputT, verified? }   own emissions and tonnes produced in the same period
 *   inputs:  [{ name, cn, country, tonnesPerTonne, kind, see?, sefa?, route? }]
 *   mode:    'declarable' (default) | 'potential'
 * }
 */
export function actualRoute(input) {
  const year = checkYear(input?.year);
  if (!year.ok) return year;
  const price = priceOrDefault(input.priceEur);
  if (!price.ok) return price;
  const quantity = quantityOrOne(input.quantityT);
  if (!quantity.ok) return quantity;
  const mode = input.mode === 'potential' ? 'potential' : 'declarable';

  const found = findGood(input.cn);
  if (!found.ok) return found;
  const good = found.value;
  if (!DIRECT_ONLY_SECTORS.includes(good.sector)) {
    return fail(
      'unsupported_sector',
      `For ${good.sector.toLowerCase()} the EU also counts electricity emissions. This version calculates actual numbers for iron, steel and aluminium goods only; the default route still works for this good.`,
      { field: 'cn' }
    );
  }

  // Own emissions come either as a total (tonnes CO2) or as a list of fuel bills.
  let direct = toNumber(input.process?.directEmissionsT);
  let fuelLines = null;
  if (Array.isArray(input.process?.fuels)) {
    const fuels = totalFuelEmissions(input.process.fuels);
    if (!fuels.ok) return fuels;
    direct = fuels.value.tCO2;
    fuelLines = fuels.value.lines;
  }
  const output = toNumber(input.process?.outputT);
  if (direct === null || direct < 0) {
    return fail('bad_direct_emissions', 'Enter the factory\'s own direct emissions for the period, in tonnes CO2 (zero or more).', { field: 'process.directEmissionsT' });
  }
  if (output === null || output <= 0) {
    return fail('bad_output', 'Enter the tonnes of this product made in the same period (more than zero).', { field: 'process.outputT' });
  }
  const processSee = direct / output;
  if (processSee > MAX_SEE) {
    return fail('implausible_process', 'Own emissions per tonne look far too high. Check that emissions and production cover the same period and units.', { field: 'process.directEmissionsT' });
  }

  if (!Array.isArray(input.inputs) || input.inputs.length === 0) {
    return fail('no_inputs', 'List the metal inputs bought for this product (or scrap), with tonnes used per tonne of product.', { field: 'inputs' });
  }

  const resolved = [];
  for (let i = 0; i < input.inputs.length; i += 1) {
    const res = resolveInput(input.inputs[i], i, { year: year.value, cscf: input.cscf, mode });
    if (!res.ok) return res;
    resolved.push(res.value);
  }

  const totalInput = resolved.reduce((s, x) => s + x.tonnesPerTonne, 0);
  if (totalInput < MIN_INPUT_PER_TONNE || totalInput > MAX_INPUT_PER_TONNE) {
    return fail(
      'mass_balance',
      `The inputs add up to ${r6(totalInput)} tonnes per tonne of product. That should be close to 1 (a little more, because of yield loss). Check the quantities.`,
      { field: 'inputs' }
    );
  }

  const bmA = benchmark(input.cn, 'A', { year: year.value, route: input.route });
  if (!bmA.ok) return bmA;

  const f = freeAllocationFactors(year.value, input.cscf);
  const processSefa = f.cbamFactor * f.cscf * bmA.value.value;
  const inputsSee = resolved.reduce((s, x) => s + x.tonnesPerTonne * x.see, 0);
  const inputsSefa = resolved.reduce((s, x) => s + x.tonnesPerTonne * x.sefa, 0);
  const see = processSee + inputsSee;
  const sefa = processSefa + inputsSefa;
  const certificatesPerTonne = Math.max(0, see - sefa);

  const processVerified = input.process?.verified === true;
  // What can be declared today. In "declarable" mode every input is a verified figure, zero by rule,
  // or an EU default value, and the rules allow default values for inputs next to the producer's own
  // verified data (Guidance No. 3, section on precursors). So it turns on the producer's own data.
  const declarable = mode === 'declarable' && processVerified;
  const fullyActual = processVerified && resolved.every((x) => x.verified);
  const warnings = [];
  for (const x of resolved) if (x.caution) warnings.push(x.caution);
  if (totalInput < 1) warnings.push('Inputs add up to less than one tonne per tonne of product. Check that nothing is missing.');
  if (f.cscfPreliminary) warnings.push(`The correction factor for ${year.value} is not published yet; 1.0 is preliminary.`);
  if (mode === 'potential' && resolved.some((x) => x.kind === 'estimate')) {
    warnings.push('This scenario uses supplier estimates that are not verified. It shows what is possible, not what can be declared today.');
  }
  if (!processVerified) {
    warnings.push('Estimate: your own fuel and production figures are not verified. The EU accepts actual values only after an accredited verifier has checked them, so until then the buyer pays on the default value.');
  }

  return ok(
    {
      route: 'actual',
      mode,
      good: { cn: formatCn(cnDigits(input.cn)), description: good.description, sector: good.sector },
      year: year.value,
      process: {
        directEmissionsT: r6(direct),
        fuels: fuelLines,
        outputT: r6(output),
        see: r6(processSee),
        benchmark: { value: bmA.value.value, column: 'A', marker: bmA.value.marker },
        sefa: r6(processSefa),
        verified: processVerified,
      },
      inputs: resolved.map((x) => ({
        ...x,
        seeContribution: r6(x.tonnesPerTonne * x.see),
        sefaContribution: r6(x.tonnesPerTonne * x.sefa),
      })),
      inputsOnDefault: resolved.filter((x) => x.usedDefault).map((x) => x.name || x.cn),
      cbamFactor: f.cbamFactor,
      cscf: f.cscf,
      see: r6(see),
      sefa: r6(sefa),
      certificatesPerTonne: r6(certificatesPerTonne),
      verified: declarable,
      fullyActual,
      ...money({ certificatesPerTonne, price: price.value, quantityT: quantity.value }),
    },
    warnings
  );
}

/**
 * Compare what the importer pays with no data against the producer's own number.
 * input: everything `actualRoute` takes, plus `country` (where the good is made).
 * Returns the default route, the declarable route (verified data only), the potential route
 * (if unverified supplier estimates were verified) and the savings.
 */
export function compare(input) {
  const base = defaultRoute(input);
  if (!base.ok) return base;
  const declarable = actualRoute({ ...input, mode: 'declarable' });
  if (!declarable.ok) return declarable;
  const hasEstimates = (input.inputs || []).some((x) => x.kind === 'estimate');
  const potential = hasEstimates ? actualRoute({ ...input, mode: 'potential' }) : null;
  if (potential && !potential.ok) return potential;

  const saving = (route) => {
    const perTonne = base.value.costPerTonneEur - route.costPerTonneEur;
    return {
      certificatesPerTonne: r6(base.value.certificatesPerTonne - route.certificatesPerTonne),
      perTonneEur: r6(perTonne),
      totalEur: base.value.quantityT === null ? null : r6(base.value.costEur - route.costEur),
      percent: base.value.costPerTonneEur > 0 ? r6((perTonne / base.value.costPerTonneEur) * 100) : 0,
    };
  };

  const warnings = [...base.warnings, ...declarable.warnings];
  const savingNow = saving(declarable.value);
  if (savingNow.perTonneEur < 0) {
    warnings.push('With the data entered, the real number is higher than the EU default. Declaring the default value would cost the buyer less.');
  }

  return ok(
    {
      default: base.value,
      declarable: declarable.value,
      potential: potential ? potential.value : null,
      // true only when the producer's own data is verified: then "declarable" is what the buyer can declare.
      countsToday: declarable.value.verified === true,
      savingNow,
      savingPotential: potential ? saving(potential.value) : null,
    },
    [...new Set(warnings)]
  );
}

// A supplier's report states its free allocation for the report year only. For another year
// the same benchmark applies with that year's CBAM factor (Guidance No. 4, Equation (2)),
// so the reported value is rescaled by the ratio of the factors.
function rescaleReportedSefa(inputs, fromYear, toYear) {
  if (!Array.isArray(inputs) || fromYear === toYear) return inputs;
  const from = CBAM_FACTOR[fromYear] * CSCF[fromYear].value;
  const to = CBAM_FACTOR[toYear] * CSCF[toYear].value;
  return inputs.map((x) => {
    const sefa = toNumber(x?.sefa);
    if (sefa === null) return x;
    return { ...x, sefa: from > 0 ? (sefa / from) * to : 0 };
  });
}

/**
 * The same comparison for every year from 2026 to 2034, as free allocation is phased out
 * and the mark-up on default values rises. The certificate price is held at the given value;
 * that is an assumption, shown as such.
 */
export function trajectory(input) {
  const rows = [];
  const price = priceOrDefault(input?.priceEur);
  if (!price.ok) return price;
  const baseYear = checkYear(input?.year);
  if (!baseYear.ok) return baseYear;
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    const res = compare({ ...input, year, inputs: rescaleReportedSefa(input.inputs, baseYear.value, year) });
    if (!res.ok) return res;
    rows.push({
      year,
      cbamFactor: CBAM_FACTOR[year],
      markup: res.value.default.markup,
      defaultCostPerTonneEur: res.value.default.costPerTonneEur,
      declarableCostPerTonneEur: res.value.declarable.costPerTonneEur,
      potentialCostPerTonneEur: res.value.potential ? res.value.potential.costPerTonneEur : null,
      savingNowPerTonneEur: res.value.savingNow.perTonneEur,
      savingPotentialPerTonneEur: res.value.savingPotential ? res.value.savingPotential.perTonneEur : null,
      preliminary: year > 2030,
    });
  }
  return ok({
    rows,
    priceEur: price.value.eur,
    assumption: `Certificate price held at EUR ${price.value.eur} per tonne CO2e (${price.value.basis}) for every year. Benchmarks and the correction factor after 2030 are not published yet.`,
  });
}
