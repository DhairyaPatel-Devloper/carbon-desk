// Company settings, also used as the first-run set-up.

import React, { useState } from 'react';
import { Button, Heading, LoadingButton, SectionMessage, Select, Stack, Text, Textfield } from '@forge/react';
import { call } from './api.js';
import { option } from './format.js';
import { Field, Problem, Row } from './ui.jsx';

export const Settings = ({ boot, onSaved, firstRun }) => {
  const s = boot.settings || {};
  const [form, setForm] = useState({
    companyName: s.companyName || '',
    country: s.country || '',
    projectKey: s.projectKey || '',
    year: s.year || boot.options.years[0],
    priceEur: s.priceEur === null || s.priceEur === undefined ? '' : String(s.priceEur),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const set = (key) => (value) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };

  const countries = boot.options.countries.map((c) => ({ label: c, value: c }));
  const projects = boot.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }));
  const years = boot.options.years.map((y) => ({ label: String(y), value: y }));
  const canSave = boot.access.setup;

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await call('saveSettings', { ...form, priceEur: form.priceEur === '' ? null : form.priceEur });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setSaved(true);
    onSaved();
  };

  if (!canSave) {
    return (
      <SectionMessage appearance="information" title={firstRun ? 'Carbon Desk is not set up yet' : 'Settings'}>
        <Text>
          {firstRun
            ? 'Ask an administrator of your Jira site to open Carbon Desk once and choose the project that will hold the carbon work.'
            : 'Only an administrator of the Jira project (or of the site) can change the settings.'}
        </Text>
      </SectionMessage>
    );
  }

  return (
    <Stack space="space.200">
      {firstRun ? null : <Heading size="small">Company settings</Heading>}
      <Problem error={error} />
      {saved ? (
        <SectionMessage appearance="success" title="Saved">
          <Text>Your settings are saved.</Text>
        </SectionMessage>
      ) : null}
      <Row>
        <Field id="companyName" label="Company name" help="As on your export invoice, in English letters (the buyer's data sheet is printed in English)." error={error?.field === 'companyName' ? error.message : null}>
          <Textfield id="companyName" value={form.companyName} onChange={(e) => set('companyName')(e.target.value)} placeholder="For example Harbor Fasteners" />
        </Field>
        <Field id="country" label="Country where the goods are made" help="Decides which EU default values apply." error={error?.field === 'country' ? error.message : null}>
          <Select inputId="country" options={countries} value={option(countries, form.country)} onChange={(o) => set('country')(o ? o.value : '')} placeholder="Choose a country" />
        </Field>
      </Row>
      <Row>
        <Field id="projectKey" label="Jira project for the carbon work" help="Requests and tasks are created here. Jira's permissions in this project decide who can see and change them." error={error?.field === 'projectKey' ? error.message : null}>
          <Select inputId="projectKey" options={projects} value={option(projects, form.projectKey)} onChange={(o) => set('projectKey')(o ? o.value : '')} placeholder="Choose a project" />
        </Field>
        <Field id="year" label="Reporting year" help="The year offered first for new requests and look-ups.">
          <Select inputId="year" options={years} value={option(years, form.year)} onChange={(o) => set('year')(o ? o.value : form.year)} />
        </Field>
      </Row>
      <Field
        id="priceEur"
        label="Certificate price (EUR per tonne CO2e)"
        help={`Leave empty to use the latest price published by the European Commission: EUR ${boot.options.latestPrice.eur} (${boot.options.latestPrice.period}).`}
        error={error?.field === 'priceEur' ? error.message : null}
      >
        <Textfield id="priceEur" value={form.priceEur} onChange={(e) => set('priceEur')(e.target.value)} placeholder={String(boot.options.latestPrice.eur)} width="medium" />
      </Field>
      <Row>
        <LoadingButton appearance="primary" isLoading={busy} onClick={save}>
          {firstRun ? 'Save and start' : 'Save settings'}
        </LoadingButton>
        {firstRun || !saved ? null : <Button onClick={() => setSaved(false)}>Close</Button>}
      </Row>
    </Stack>
  );
};
