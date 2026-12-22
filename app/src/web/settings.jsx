// Company settings, also used as the first-run set-up, and the removal of the sample data.

import React, { useState } from 'react';
import { call } from '../frontend/api.js';
import { Banner, Button, Card, Field, Input, Problem, Select } from './kit.jsx';

export const Settings = ({ boot, onSaved, firstRun }) => {
  const s = boot.settings || {};
  // By id, because a project can get a new key. One that is gone is left empty, to be chosen again.
  const current = boot.projects.find((p) => p.id === s.projectId) || (firstRun && boot.projects.length === 1 ? boot.projects[0] : null);
  const [form, setForm] = useState({
    companyName: s.companyName || '',
    country: s.country || '',
    projectKey: current?.key || '',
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
  const bad = (field) => (error?.field === field ? error.message : null);
  const countries = boot.options.countries.map((c) => ({ label: c, value: c }));
  const projects = boot.projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }));
  const years = boot.options.years.map((y) => ({ label: String(y), value: y }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await call('saveSettings', { ...form, priceEur: form.priceEur === '' ? null : form.priceEur });
    if (!r.ok) {
      setBusy(false);
      setError(r.error);
      return;
    }
    await onSaved();
    setBusy(false);
    setSaved(true);
  };

  const lookAgain = async () => {
    setBusy(true);
    await onSaved();
    setBusy(false);
  };

  if (!boot.access.setup) {
    return (
      <Banner tone="info" title={firstRun ? 'Carbon Desk is not set up yet' : 'Settings'}>
        {firstRun ? 'Ask an administrator of your Jira site to open Carbon Desk once and choose the project that will hold the carbon work.' : 'Only an administrator of the Jira project (or of the site) can change the settings.'}
      </Banner>
    );
  }

  return (
    <Card title={firstRun ? 'Set up Carbon Desk' : 'Company settings'}>
      <Problem error={error} />
      {saved ? (
        <Banner tone="ok" title="Saved">
          Your settings are saved.
        </Banner>
      ) : null}
      {projects.length ? null : (
        <Banner tone="warn" title={boot.projectsProblem ? 'Your Jira projects could not be listed' : 'No Jira project to put the work in'}>
          <p>{boot.projectsProblem || 'Carbon Desk needs a Jira project in which you can create work. Create one in Jira first (any template will do), then come back here.'}</p>
          <Button small busy={busy} onClick={lookAgain}>
            Look for projects again
          </Button>
        </Banner>
      )}
      <div className="form">
        <Field id="companyName" label="Company name" hint="As on your export invoice, in English letters." error={bad('companyName')}>
          <Input id="companyName" value={form.companyName} onChange={set('companyName')} placeholder="For example Harbor Fasteners" />
        </Field>
        <Field id="country" label="Country where the goods are made" hint="Decides which EU default values apply." error={bad('country')}>
          <Select id="country" options={countries} value={form.country} onChange={set('country')} placeholder="Choose a country" />
        </Field>
        <Field id="projectKey" label="Jira project for the carbon work" hint="Requests and tasks are created here. Its permissions decide who can see and change them." error={bad('projectKey')}>
          <Select id="projectKey" options={projects} value={form.projectKey} onChange={set('projectKey')} placeholder="Choose a project" />
        </Field>
        <Field id="year" label="Reporting year" hint="Offered first for new requests and look-ups.">
          <Select id="year" options={years} value={form.year} onChange={set('year')} />
        </Field>
        <Field id="priceEur" label="Certificate price (EUR per tonne CO2e)" hint={`Leave empty for the latest price published by the European Commission: EUR ${boot.options.latestPrice.eur} (${boot.options.latestPrice.period}).`} error={bad('priceEur')}>
          <Input id="priceEur" value={form.priceEur} onChange={set('priceEur')} placeholder={String(boot.options.latestPrice.eur)} inputMode="decimal" />
        </Field>
      </div>
      <div className="actions">
        <Button kind="primary" busy={busy} onClick={save}>
          {firstRun ? 'Save and start' : 'Save settings'}
        </Button>
      </div>
    </Card>
  );
};

export const SampleControls = ({ boot, reload }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!boot.access.admin) return null;
  const run = async (name) => {
    setBusy(true);
    setError(null);
    const r = await call(name, {});
    if (r.ok) await reload();
    else setError(r.error);
    setBusy(false);
  };
  if (!boot.sampleLoaded) {
    return (
      <Card title="Sample data" sub={`Adds two suppliers, two products and two requests to ${boot.settings.projectName}, marked as sample. Your own data stays as it is.`}>
        <Problem error={error} />
        <div className="actions">
          <Button busy={busy} onClick={() => run('loadSample')}>
            Load the sample exporter
          </Button>
        </div>
      </Card>
    );
  }
  return (
    <Card title="Sample data" sub="Removing it deletes the sample suppliers, products and requests from Carbon Desk. The sample work items stay in Jira.">
      <Problem error={error} />
      <div className="actions">
        <Button busy={busy} onClick={() => run('removeSample')}>
          Remove the sample data
        </Button>
      </div>
    </Card>
  );
};
