// Fixed numbers used by the engine. Every value names its official source.
// Nothing here is estimated by us. Values that the EU has not published yet are null
// and must be entered by the user in the app settings.

export const SOURCES = {
  methodology: {
    title: 'Commission Implementing Regulation (EU) 2025/2547 (the "Methodology Act")',
    note: 'Rules for calculating emissions embedded in goods.',
  },
  guidance3: {
    title: 'Guidance No. 3 - CBAM methods for the calculation of emissions embedded in goods',
    publisher: 'European Commission, DG TAXUD',
    published: '2026-08-14',
  },
  guidance4: {
    title:
      'Guidance No. 4 - CBAM calculation of the free allocation adjustment to the number of CBAM certificates to be surrendered',
    publisher: 'European Commission, DG TAXUD',
    published: '2026-08-14',
  },
  cscfDecision: {
    title: 'Commission Implementing Decision (EU) 2026/1862 of 23 July 2026',
    note: 'Cross-sectoral correction factor is 100% for each year 2026 to 2030 (Article 1).',
  },
  certificatePrice: {
    title: 'Price of CBAM certificates, published by the European Commission each quarter for 2026 imports',
    note: 'Q1 published 7 April 2026, Q2 6 July 2026, Q3 5 October 2026. Q4 is due on 4 January 2027.',
  },
};

// Share of EU ETS free allocation still in place ("CBAM factor"), by production year.
// Source: Guidance No. 4, Table 2-1 (Article 10a(1a) of Directive 2003/87/EC).
export const CBAM_FACTOR = Object.freeze({
  2026: 0.975,
  2027: 0.95,
  2028: 0.9,
  2029: 0.775,
  2030: 0.515,
  2031: 0.39,
  2032: 0.265,
  2033: 0.14,
  2034: 0,
});

// Cross-sectoral correction factor. Fixed at 100% for 2026-2030 by Implementing Decision
// (EU) 2026/1862. Not yet set for 2031 onwards: Guidance No. 4 lists 1.0 as preliminary.
export const CSCF = Object.freeze({
  2026: { value: 1, preliminary: false },
  2027: { value: 1, preliminary: false },
  2028: { value: 1, preliminary: false },
  2029: { value: 1, preliminary: false },
  2030: { value: 1, preliminary: false },
  2031: { value: 1, preliminary: true },
  2032: { value: 1, preliminary: true },
  2033: { value: 1, preliminary: true },
  2034: { value: 1, preliminary: true },
});

export const FIRST_YEAR = 2026;
export const LAST_YEAR = 2034;

// Mark-up added to default values. Source: Guidance No. 3, section on default values
// (Implementing Regulation (EU) 2025/2621): 10% in 2026, 20% in 2027, 30% from 2028;
// 1% for fertilisers in every year.
export function markupFor(sector, year) {
  if (sector === 'Fertilisers') return 0.01;
  if (year <= 2026) return 0.1;
  if (year === 2027) return 0.2;
  return 0.3;
}

// Goods for which only direct emissions count in the definitive period
// (goods listed in Annex II to Regulation (EU) 2023/956). Cement and fertilisers also count
// indirect emissions (electricity).
export const DIRECT_ONLY_SECTORS = Object.freeze(['Iron and steel', 'Aluminium', 'Hydrogen']);

// Price of one CBAM certificate (EUR per tonne CO2e) for goods imported in each quarter of 2026.
export const CERTIFICATE_PRICE_EUR = Object.freeze({
  '2026-Q1': 75.36,
  '2026-Q2': 75.28,
  '2026-Q3': 82.32,
  '2026-Q4': null, // due 4 January 2027
});

export const LATEST_PUBLISHED_PRICE = Object.freeze({ period: '2026-Q3', eur: 82.32 });

// Production route markers used in the default value and benchmark tables.
// Source: Guidance No. 4, Table 2-2.
export const ROUTE_LABELS = Object.freeze({
  A: 'Grey clinker / cement',
  B: 'White clinker / cement',
  C: 'Carbon steel, blast furnace / basic oxygen furnace',
  D: 'Carbon steel, direct reduced iron / electric arc furnace',
  E: 'Carbon steel, scrap / electric arc furnace',
  F: 'Low alloy steel, blast furnace / basic oxygen furnace',
  G: 'Low alloy steel, direct reduced iron / electric arc furnace',
  H: 'Low alloy steel, scrap / electric arc furnace',
  J: 'High alloy steel, electric arc furnace',
  K: 'Primary aluminium',
  L: 'Secondary aluminium (remelted scrap)',
});

// Year variants in the benchmark table. Source: Guidance No. 4, section 2.2.1.3:
// (1) applies to production years 2026-27, (2) to 2028-30.
// The EU has not published values beyond 2030; we keep (2) and flag the result as preliminary.
export function yearVariant(year) {
  return year <= 2027 ? '1' : '2';
}

// Standard fuel factors. Source: Methodology Act, Annex II, section G, Table 2
// (reproduced as Table 4-7 in Guidance No. 3; values from the IPCC 2006 Guidelines).
// ef  = emission factor in tonnes CO2 per terajoule
// ncv = net calorific value in terajoules per gigagram, which equals gigajoules per tonne
export const FUELS = Object.freeze([
  { key: 'natural_gas', name: 'Natural gas', ef: 56.1, ncv: 48.0 },
  { key: 'lpg', name: 'Liquefied petroleum gases (LPG)', ef: 63.1, ncv: 47.3 },
  { key: 'diesel', name: 'Gas/Diesel oil', ef: 74.1, ncv: 43.0 },
  { key: 'residual_fuel_oil', name: 'Residual fuel oil (furnace oil)', ef: 77.4, ncv: 40.4 },
  { key: 'kerosene', name: 'Kerosene (other than jet kerosene)', ef: 71.9, ncv: 43.8 },
  { key: 'motor_gasoline', name: 'Motor gasoline (petrol)', ef: 69.3, ncv: 44.3 },
  { key: 'naphtha', name: 'Naphtha', ef: 73.3, ncv: 44.5 },
  { key: 'petroleum_coke', name: 'Petroleum coke', ef: 97.5, ncv: 32.5 },
  { key: 'anthracite', name: 'Anthracite', ef: 98.3, ncv: 26.7 },
  { key: 'coking_coal', name: 'Coking coal', ef: 94.6, ncv: 28.2 },
  { key: 'other_bituminous_coal', name: 'Other bituminous coal', ef: 94.6, ncv: 25.8 },
  { key: 'sub_bituminous_coal', name: 'Sub-bituminous coal', ef: 96.1, ncv: 18.9 },
  { key: 'lignite', name: 'Lignite', ef: 101.0, ncv: 11.9 },
  { key: 'coke_oven_coke', name: 'Coke oven coke and lignite coke', ef: 107.0, ncv: 28.2 },
  { key: 'coke_oven_gas', name: 'Coke oven gas', ef: 44.4, ncv: 38.7 },
  { key: 'waste_oils', name: 'Waste oils', ef: 73.3, ncv: 40.2 },
]);

export const FUEL_BY_KEY = Object.freeze(Object.fromEntries(FUELS.map((f) => [f.key, f])));

// Units a fuel quantity may be entered in.
//   t, kg : mass. Uses the standard net calorific value above.
//   GJ    : energy (as printed on many gas bills). Uses the emission factor only.
//   MWh   : energy; 1 MWh = 3.6 GJ.
// Volume units (litres, cubic metres) are accepted only together with the user's own
// conversion to kilograms, because the official table gives no densities.
export const FUEL_UNITS = Object.freeze(['t', 'kg', 'GJ', 'MWh', 'L', 'm3']);
export const GJ_PER_MWH = 3.6;
