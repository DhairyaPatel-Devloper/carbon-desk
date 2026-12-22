// Company settings: who the exporter is, which Jira project holds the work, and the price used.

import { FIRST_YEAR, LAST_YEAR, LATEST_PUBLISHED_PRICE } from '../engine/constants.mjs';
import { isSelectableCountry, selectableCountries } from '../engine/catalogue.mjs';
import { fail, ok } from '../engine/result.mjs';
import * as v from './validate.mjs';

export const SETTINGS_KEY = 'settings';

export async function getSettings(store) {
  return (await store.get(SETTINGS_KEY)) || null;
}

export function settingsOptions() {
  const years = [];
  for (let y = FIRST_YEAR; y <= LAST_YEAR; y += 1) years.push(y);
  return { countries: selectableCountries(), years, latestPrice: LATEST_PUBLISHED_PRICE };
}

export async function saveSettings(ctx, input) {
  const checked = v.all({
    companyName: v.text(input?.companyName, { field: 'companyName', label: 'Company name', max: 100 }),
    country: v.text(input?.country, { field: 'country', label: 'Country of production', max: 80 }),
    projectKey: v.text(input?.projectKey, { field: 'projectKey', label: 'Jira project', max: 20 }),
    year: v.number(input?.year, { field: 'year', label: 'Reporting year', min: FIRST_YEAR, max: LAST_YEAR }),
    priceEur: v.number(input?.priceEur, { field: 'priceEur', label: 'Certificate price', min: 0, max: 1000, required: false }),
  });
  if (!checked.ok) return checked;
  const value = checked.value;
  if (!isSelectableCountry(value.country)) {
    return fail('unknown_country', 'Choose the country from the list. It decides which EU default values apply.', { field: 'country' });
  }
  if (!Number.isInteger(value.year)) return fail('bad_year', 'Reporting year must be a whole year.', { field: 'year' });

  const projects = await ctx.jira.projects();
  if (!projects.ok) return projects;
  const project = projects.value.find((x) => x.key === value.projectKey);
  if (!project) {
    return fail('unknown_project', 'Choose a Jira project you can create work in.', { field: 'projectKey' });
  }

  const previous = await getSettings(ctx.store);
  const settings = {
    companyName: value.companyName,
    country: value.country,
    projectKey: project.key,
    projectId: project.id,
    projectName: project.name,
    year: value.year,
    priceEur: value.priceEur, // null means: use the latest price the Commission has published
    createdAt: previous?.createdAt || ctx.now().toISOString(),
    updatedAt: ctx.now().toISOString(),
    updatedBy: ctx.user?.displayName || null,
  };
  await ctx.store.set(SETTINGS_KEY, settings);
  return ok(settings);
}
