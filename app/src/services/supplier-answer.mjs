// Checks what a supplier sends through the public form. Used by the form handler and the tests.
// Nothing here trusts the browser: every field is checked again on the server.

import { isKnownCountry, routeOptions } from '../engine/catalogue.mjs';
import { fail, ok } from '../engine/result.mjs';
import * as v from './validate.mjs';

export const MAX_SUPPLIER_SEE = 15; // t CO2e per tonne; above this is a typing mistake, not steel or aluminium
export const PROOF_MAX_BYTES = 3 * 1024 * 1024;
export const PROOF_TYPES = Object.freeze({
  'application/pdf': { ext: 'pdf', magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  'image/jpeg': { ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
  'image/png': { ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47] },
});

export function checkSupplierAnswer(form, { cn, year, thisYear }) {
  const answer = v.oneOf(form?.answer, ['number', 'no_number'], { field: 'answer', label: 'Your answer' });
  if (!answer.ok) return answer;
  const common = v.all({
    contactName: v.text(form?.contactName, { field: 'contactName', label: 'Your name', max: 80 }),
    contact: v.text(form?.contact, { field: 'contact', label: 'Phone or email', max: 100 }),
    note: v.text(form?.note, { field: 'note', label: 'Note', max: 1000, required: false, multiline: true }),
  });
  if (!common.ok) return common;

  if (answer.value === 'no_number') {
    const mill = v.all({
      millName: v.text(form?.millName, { field: 'millName', label: 'Name of the mill or producer', max: 120, required: false }),
      millContact: v.text(form?.millContact, { field: 'millContact', label: 'Mill contact', max: 120, required: false }),
    });
    if (!mill.ok) return mill;
    return ok({ answer: 'no_number', ...common.value, ...mill.value });
  }

  const numbers = v.all({
    see: v.number(form?.see, { field: 'see', label: 'Emissions per tonne', min: 0, max: MAX_SUPPLIER_SEE }),
    period: v.number(form?.period, { field: 'period', label: 'Year the figure covers', min: 2020, max: thisYear }),
    installation: v.text(form?.installation, { field: 'installation', label: 'Name of the plant', max: 120 }),
    country: v.text(form?.country, { field: 'country', label: 'Country of the plant', max: 80 }),
    verified: v.oneOf(form?.verified, ['yes', 'no'], { field: 'verified', label: 'Checked by an accredited verifier' }),
  });
  if (!numbers.ok) return numbers;
  if (!Number.isInteger(numbers.value.period)) return fail('bad_year', 'Enter the year as a whole number, for example 2026.', { field: 'period' });
  if (!isKnownCountry(numbers.value.country)) return fail('unknown_country', 'Choose the country from the list.', { field: 'country' });

  const routes = routeOptions(cn, year);
  let route = null;
  if (routes.length) {
    const picked = v.oneOf(form?.route, routes.map((r) => r.letter), { field: 'route', label: 'How the metal was made' });
    if (!picked.ok) return picked;
    route = picked.value;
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
  const match = Object.entries(PROOF_TYPES).find(([, t]) => t.magic.every((byte, i) => bytes[i] === byte));
  if (!match) return fail('bad_file_type', 'Attach a PDF, a JPG photo or a PNG image.', { field: 'proof' });
  const [contentType, type] = match;
  const stem = v
    .cleanText(input.name || 'proof')
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[^A-Za-z0-9 _-]+/g, '_')
    .replace(/^[_\s]+|[_\s]+$/g, '')
    .slice(0, 60);
  return ok({ filename: `${stem || 'proof'}.${type.ext}`, contentType, bytes, size: bytes.length });
}
