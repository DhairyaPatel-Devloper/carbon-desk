// How numbers and dates are shown. Kept in one place so every screen agrees.

export const eur = (n, digits = 0) =>
  n === null || n === undefined || Number.isNaN(Number(n))
    ? 'n/a'
    : `EUR ${Number(n).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

export const num = (n, digits = 2) =>
  n === null || n === undefined || Number.isNaN(Number(n)) ? 'n/a' : Number(n).toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: digits });

export const pct = (n) => (n === null || n === undefined ? 'n/a' : `${Math.round(Number(n))}%`);

export const dateText = (iso) => {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

// Whole days from the user's own calendar day (not the UTC day) to the due date.
export const daysUntil = (iso, now = new Date()) => {
  const due = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).getTime();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86400000);
};

const UNIT_NAMES = { t: 'tonnes', kg: 'kilograms', GJ: 'GJ (net calorific value)', MWh: 'MWh', L: 'litres', m3: 'cubic metres' };
export const unitName = (unit) => UNIT_NAMES[unit] || unit;

export const dueText = (iso, now = new Date()) => {
  const d = daysUntil(iso, now);
  if (Number.isNaN(d)) return '';
  if (d < 0) return `${-d} day${d === -1 ? '' : 's'} late`;
  if (d === 0) return 'due today';
  return `${d} day${d === 1 ? '' : 's'} left`;
};

export const option = (options, value) => options.find((o) => o.value === value) || null;
