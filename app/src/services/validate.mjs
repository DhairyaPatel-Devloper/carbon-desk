// Small input checks shared by the services. Every check returns ok(value) or fail(code, message, {field}).

import { fail, ok, toNumber } from '../engine/result.mjs';

// Control characters (other than tab and new line) never belong in what people type here.
// eslint-disable-next-line no-control-regex -- removing control characters is the point
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function cleanText(value) {
  // Only what a person can type counts as text. Lists and objects are refused, never turned into words.
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(CONTROL, '').replace(/\r\n?/g, '\n').trim();
}

export function text(value, { field, label, max = 120, required = true, multiline = false }) {
  let s = cleanText(value);
  if (!multiline) s = s.replace(/\s+/g, ' ');
  if (!s) {
    return required ? fail('required', `${label} is needed.`, { field }) : ok('');
  }
  if (s.length > max) return fail('too_long', `${label} is too long (at most ${max} characters).`, { field });
  return ok(s);
}

export function number(value, { field, label, min = 0, max = 1e9, required = true, moreThanMin = false }) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return required ? fail('required', `${label} is needed.`, { field }) : ok(null);
  }
  if (typeof value === 'string' && /^\s*-?\d{1,3}(,\d{3})+\s*$/.test(value)) {
    return fail('unclear_number', `${label}: "${value.trim()}" could mean two things. Write it without a comma for thousands, for example 1000 or 1.5.`, { field });
  }
  const n = toNumber(value);
  if (n === null) return fail('not_a_number', `${label} must be a number.`, { field });
  if (moreThanMin ? n <= min : n < min) {
    return fail('too_small', `${label} must be ${moreThanMin ? 'more than' : 'at least'} ${min}.`, { field });
  }
  if (n > max) return fail('too_large', `${label} looks too large (at most ${max}).`, { field });
  return ok(n);
}

export function oneOf(value, allowed, { field, label, required = true }) {
  const s = cleanText(value);
  if (!s) return required ? fail('required', `${label} is needed.`, { field }) : ok(null);
  if (!allowed.includes(s)) return fail('not_allowed', `${label}: choose one of the listed options.`, { field });
  return ok(s);
}

export function isoDate(value, { field, label, required = true }) {
  const s = cleanText(value);
  if (!s) return required ? fail('required', `${label} is needed.`, { field }) : ok(null);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return fail('bad_date', `${label} must be a date (YYYY-MM-DD).`, { field });
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
    return fail('bad_date', `${label} is not a real date.`, { field });
  }
  return ok(s);
}

export function email(value, { field, label, required = false }) {
  const s = cleanText(value);
  if (!s) return required ? fail('required', `${label} is needed.`, { field }) : ok('');
  if (s.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s)) {
    return fail('bad_email', `${label} does not look like an email address.`, { field });
  }
  return ok(s);
}

// Runs checks in order and returns the first failure, or ok(values).
export function all(checks) {
  const values = {};
  for (const [key, result] of Object.entries(checks)) {
    if (!result.ok) return result;
    values[key] = result.value;
  }
  return ok(values);
}

export const today = (now = new Date()) => now.toISOString().slice(0, 10);
