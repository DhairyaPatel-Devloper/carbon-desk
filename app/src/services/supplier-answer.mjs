// Checks what a supplier sends through the public form. Used by the form handler and the tests.
// Nothing here trusts the browser: every field is checked again on the server.

import { benchmark, isSelectableCountry, routeOptions } from '../engine/catalogue.mjs';
import { FIRST_YEAR, ROUTE_LABELS } from '../engine/constants.mjs';
import { fail, ok } from '../engine/result.mjs';
import * as v from './validate.mjs';

export const MAX_SUPPLIER_SEE = 15; // t CO2e per tonne; above this is a typing mistake, not steel or aluminium
export const PROOF_MAX_BYTES = 3 * 1024 * 1024;
const startsWith = (bytes, magic) => magic.every((byte, i) => bytes[i] === byte);
const tailHas = (bytes, text, within) => bytes.subarray(Math.max(0, bytes.length - within)).includes(Buffer.from(text, 'latin1'));

// A file must begin AND end like the type it claims to be, and be more than a few bytes.
// This does not prove what the document says; a person still has to read it before accepting.
export const PROOF_TYPES = Object.freeze({
  'application/pdf': {
    ext: 'pdf',
    looksRight: (bytes) => bytes.length >= 64 && /^%PDF-[12]\.\d/.test(bytes.subarray(0, 8).toString('latin1')) && tailHas(bytes, '%%EOF', 1024),
  },
  'image/jpeg': {
    ext: 'jpg',
    looksRight: (bytes) => bytes.length >= 64 && startsWith(bytes, [0xff, 0xd8, 0xff]) && bytes.subarray(Math.max(0, bytes.length - 64)).includes(Buffer.from([0xff, 0xd9])),
  },
  'image/png': {
    ext: 'png',
    looksRight: (bytes) => bytes.length >= 64 && startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) && tailHas(bytes, 'IEND', 16),
  },
});
export const PROOF_NAME_MAX = 200;

// The years a figure may cover: from the first year of the rule up to the request's year, and never
// a year that has not started yet (nobody has actual emissions for a future year).
export function answerYears(year, thisYear) {
  const last = Math.max(FIRST_YEAR, Math.min(year, thisYear));
  const years = [];
  for (let y = last; y >= FIRST_YEAR; y -= 1) years.push(y);
  return years;
}

export function checkSupplierAnswer(form, { cn, year, thisYear }) {
  const answer = v.oneOf(form?.answer, ['number', 'no_number'], { field: 'answer', label: 'Your answer' });
  if (!answer.ok) return answer;
  const common = v.all({
    contactName: v.text(form?.contactName, { field: 'contactName', label: 'Your name', max: 80 }),
    contact: v.text(form?.contact, { field: 'contact', label: 'Phone or email', max: 100 }),
    note: v.text(form?.note, { field: 'note', label: 'Note', max: 1000, required: false, multiline: true }),
  });

  if (answer.value === 'no_number') {
    const mill = v.all({
      millName: v.text(form?.millName, { field: 'millName', label: 'Name of the mill or producer', max: 120, required: false }),
      millContact: v.text(form?.millContact, { field: 'millContact', label: 'Mill contact', max: 120, required: false }),
    });
    if (!mill.ok) return mill;
    if (!common.ok) return common;
    return ok({ answer: 'no_number', ...common.value, ...mill.value });
  }

  const numbers = v.all({
    see: v.number(form?.see, { field: 'see', label: 'Emissions per tonne', min: 0, max: MAX_SUPPLIER_SEE }),
    period: v.number(form?.period, { field: 'period', label: 'Year the figure covers', min: FIRST_YEAR, max: answerYears(year, thisYear)[0] }),
    installation: v.text(form?.installation, { field: 'installation', label: 'Name of the plant', max: 120 }),
    country: v.text(form?.country, { field: 'country', label: 'Country of the plant', max: 80 }),
    verified: v.oneOf(form?.verified, ['yes', 'no'], { field: 'verified', label: 'Checked by an accredited verifier' }),
  });
  if (!numbers.ok) return numbers;
  if (!Number.isInteger(numbers.value.period)) return fail('bad_year', 'Enter the year as a whole number, for example 2026.', { field: 'period' });
  if (!isSelectableCountry(numbers.value.country)) return fail('unknown_country', 'Choose the country from the list.', { field: 'country' });

  const routes = routeOptions(cn, year);
  let route = null;
  if (routes.length) {
    const picked = v.oneOf(form?.route, routes.map((r) => r.letter), { field: 'route', label: 'How the metal was made' });
    if (!picked.ok) return picked;
    route = picked.value;
  }
  let verifierName = '';
  if (numbers.value.verified === 'yes') {
    const named = v.text(form?.verifierName, { field: 'verifierName', label: 'Name of the accredited verifier', max: 120 });
    if (!named.ok) return named;
    verifierName = named.value;
  }
  // Asked last on the form, so named last: the first gap a supplier hears about is the first one they see.
  if (!common.ok) return common;
  // A figure far below the benchmark of the chosen route usually means the wrong route was picked.
  let lowForRoute = null;
  const bm = route ? benchmark(cn, 'B', { year, route }) : null;
  if (bm?.ok && numbers.value.see < 0.5 * bm.value.value) {
    lowForRoute = `${numbers.value.see} t CO2e per tonne is very low for the route "${ROUTE_LABELS[route] || route}" (EU benchmark ${bm.value.value}). Check the production route with the supplier before you accept.`;
  }
  const warnings = [];
  if (numbers.value.period !== year) {
    warnings.push(`The figure covers ${numbers.value.period}, but the request is for ${year}. The buyer may ask for a figure for ${year}.`);
  }
  return ok(
    {
      answer: 'number',
      ...common.value,
      see: numbers.value.see,
      period: numbers.value.period,
      installation: numbers.value.installation,
      country: numbers.value.country,
      route,
      verified: numbers.value.verified === 'yes',
      ...(verifierName ? { verifierName } : {}),
      ...(lowForRoute ? { lowForRoute } : {}),
    },
    warnings
  );
}

// A proof file arrives as base64 text. It is accepted only if the bytes really are a PDF, JPEG or PNG.
export function checkProof(input) {
  if (!input || !input.data) return ok(null);
  const data = String(input.data).replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(data) || data.length % 4 !== 0) {
    return fail('bad_file', 'The file could not be read. Try attaching it again.', { field: 'proof' });
  }
  if (data.length > Math.ceil((PROOF_MAX_BYTES * 4) / 3) + 4) {
    return fail('file_too_large', 'The file is too large. Send a PDF or photo under 3 MB.', { field: 'proof' });
  }
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length === 0) return ok(null);
  if (bytes.length > PROOF_MAX_BYTES) return fail('file_too_large', 'The file is too large. Send a PDF or photo under 3 MB.', { field: 'proof' });
  const match = Object.entries(PROOF_TYPES).find(([, t]) => t.looksRight(bytes));
  if (!match) return fail('bad_file_type', 'Attach a complete PDF, JPG photo or PNG image. This file is not one of those, or it is cut off.', { field: 'proof' });
  const [contentType, type] = match;
  // The name is cut first and trimmed without a regular expression that could run slowly on hostile input.
  let stem = v.cleanText(String(input.name ?? 'proof').slice(0, PROOF_NAME_MAX)).replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[^A-Za-z0-9 _-]/g, '_');
  let start = 0;
  let end = stem.length;
  while (start < end && (stem[start] === '_' || stem[start] === ' ')) start += 1;
  while (end > start && (stem[end - 1] === '_' || stem[end - 1] === ' ')) end -= 1;
  stem = stem.slice(start, end).replace(/_{2,}/g, '_').slice(0, 60);
  return ok({ filename: `${stem || 'proof'}.${type.ext}`, contentType, bytes, size: bytes.length });
}
