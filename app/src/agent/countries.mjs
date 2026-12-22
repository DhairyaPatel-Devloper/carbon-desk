// People type country names in many ways. Match them to the names the EU tables use.

import { listCountries } from '../engine/catalogue.mjs';

const ALIASES = {
  turkey: 'Türkiye', turkiye: 'Türkiye', vietnam: 'Viet Nam', 'south korea': 'Korea, Republic of (South Korea)', korea: 'Korea, Republic of (South Korea)',
  'north korea': "North Korea (Democratic People's Republic of Korea)", russia: 'Russian Federation', iran: 'Iran, Islamic Republic of', usa: 'United States', us: 'United States',
  'united states of america': 'United States', america: 'United States', uk: 'United Kingdom', 'great britain': 'United Kingdom', britain: 'United Kingdom', uae: 'United Arab Emirates',
  tanzania: 'Tanzania, United Republic of', moldova: 'Moldova, Republic of', "cote d'ivoire": 'Ivory Coast', 'dr congo': 'Congo, Democratic Republic of',
};
// Goods from these places are not charged under CBAM (EU members, and the EEA states and Switzerland).
const NOT_CHARGED = [
  'austria', 'belgium', 'bulgaria', 'croatia', 'cyprus', 'czechia', 'czech republic', 'denmark', 'estonia', 'finland', 'france', 'germany', 'greece', 'hungary', 'ireland', 'italy',
  'latvia', 'lithuania', 'luxembourg', 'malta', 'netherlands', 'poland', 'portugal', 'romania', 'slovakia', 'slovenia', 'spain', 'sweden', 'iceland', 'liechtenstein', 'norway', 'switzerland',
];

export function resolveCountry(typed) {
  const key = String(typed ?? '').trim().toLowerCase();
  if (NOT_CHARGED.includes(key)) return { notCharged: true };
  const name = listCountries().find((x) => x.toLowerCase() === key) || (Object.hasOwn(ALIASES, key) ? ALIASES[key] : null);
  return { name: name || String(typed ?? '').trim(), listed: Boolean(name) };
}
