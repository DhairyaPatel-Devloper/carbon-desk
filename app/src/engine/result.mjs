// One result shape for every engine call, so callers never have to catch thrown strings.
//   ok(value)                       -> { ok: true, value, warnings: [] }
//   fail(code, message, details?)   -> { ok: false, error: { code, message, ...details } }

export function ok(value, warnings = []) {
  return { ok: true, value, warnings };
}

export function fail(code, message, details = {}) {
  return { ok: false, error: { code, message, ...details } };
}

// Round to 6 decimals to remove floating point noise without hiding real precision.
export function r6(x) {
  return Math.round((x + Number.EPSILON) * 1e6) / 1e6;
}

export function isFiniteNumber(x) {
  return typeof x === 'number' && Number.isFinite(x);
}

// Accepts numbers or numeric strings ("12.5", "12,5"); returns a finite number or null.
export function toNumber(x) {
  if (isFiniteNumber(x)) return x === 0 ? 0 : x;
  if (typeof x !== 'string') return null;
  const s = x.trim().replace(/\s+/g, '');
  if (s === '') return null;
  // "1,000" could be one thousand or one: refuse it instead of guessing.
  if (/^-?\d{1,3}(,\d{3})+$/.test(s)) return null;
  // "1.000,5" uses the comma as the decimal mark: refuse it instead of reading it as 1.0005.
  if (s.includes('.') && s.lastIndexOf(',') > s.indexOf('.')) return null;
  // "1,5" -> 1.5 ; "1,234.5" -> 1234.5
  const normalised = /^-?\d+,\d+$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(normalised)) return null;
  const n = Number(normalised);
  if (!Number.isFinite(n)) return null;
  return n === 0 ? 0 : n; // never negative zero
}
