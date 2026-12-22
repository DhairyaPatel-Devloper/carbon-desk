// One short form that makes a real order: mills, product, request and Jira tasks together.

import React, { useState } from 'react';
import { call } from '../frontend/api.js';
import { Button, Card, Field, Input, PageHead, Problem, Select } from './kit.jsx';

const inDays = (days) => {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
};

export const QuickStart = ({ boot, onCreated, onCancel }) => {
  const blankMill = () => ({ name: '', country: boot.settings.country, email: '' });
  const [form, setForm] = useState({ buyerName: '', product: 'bolts', quantityT: '', dueDate: inDays(21), mills: [blankMill()], fuel: 'natural_gas', fuelQuantity: '', fuelUnit: 't', outputT: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setMill = (i, key) => (value) => setForm((f) => ({ ...f, mills: f.mills.map((m, j) => (j === i ? { ...m, [key]: value } : m)) }));
  const bad = (field) => (error?.field === field && error.mill === undefined ? error.message : null);
  const badMill = (i, field) => (error?.field === field && error.mill === i ? error.message : null);
  const preset = boot.options.presets.find((p) => p.key === form.product);
  const countries = boot.options.countries.map((c) => ({ label: c, value: c }));

  const example = () => {
    setError(null);
    setForm((f) => ({ ...f, buyerName: 'Lindqvist Components AB', quantityT: '60', mills: [{ name: 'Northgate Steel', country: boot.settings.country, email: f.mills[0].email }], fuel: 'natural_gas', fuelQuantity: '25', fuelUnit: 't', outputT: '900' }));
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    const r = await call('quickStart', form);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    return onCreated(r.value, r.warnings || []);
  };

  return (
    <div className="stack">
      <PageHead title="Your own order" sub="Fill this in once. The mills, the product, the request and the Jira tasks are made for you.">
        <Button small onClick={example}>
          Fill in an example
        </Button>
      </PageHead>
      <Problem error={error} />
      <Card title="The order">
        <div className="form">
          <Field id="qBuyer" label="Buyer in the EU" error={bad('buyerName')}>
            <Input id="qBuyer" value={form.buyerName} onChange={set('buyerName')} placeholder="Company name" />
          </Field>
          <Field id="qProduct" label="What you sell" hint={`CN ${preset.cn}, made from ${preset.input.toLowerCase()} (${preset.tonnes} t per tonne). You can change this later under Products.`}>
            <Select id="qProduct" options={boot.options.presets.map((p) => ({ label: p.name, value: p.key }))} value={form.product} onChange={set('product')} />
          </Field>
          <Field id="qTonnes" label="Tonnes in this order" error={bad('quantityT')}>
            <Input id="qTonnes" value={form.quantityT} onChange={set('quantityT')} placeholder="100" inputMode="decimal" />
          </Field>
          <Field id="qDue" label="Answer needed by" error={bad('dueDate')}>
            <input id="qDue" type="date" value={form.dueDate} onChange={(e) => set('dueDate')(e.target.value)} />
          </Field>
        </div>
      </Card>
      <Card title="Who you buy the metal from" sub="Each mill gets its own private form. Add your own email to try it as the mill.">
        {form.mills.map((m, i) => (
          <div className="form mill" key={i}>
            <Field id={`qMill${i}`} label={`Mill ${i + 1}`} error={badMill(i, 'name')}>
              <Input id={`qMill${i}`} value={m.name} onChange={setMill(i, 'name')} placeholder="Mill or trader" />
            </Field>
            <Field id={`qCountry${i}`} label="Country" error={badMill(i, 'country')}>
              <Select id={`qCountry${i}`} options={countries} value={m.country} onChange={setMill(i, 'country')} />
            </Field>
            <Field id={`qEmail${i}`} label="Email (optional)" error={badMill(i, 'email')}>
              <Input id={`qEmail${i}`} value={m.email} onChange={setMill(i, 'email')} inputMode="email" />
            </Field>
          </div>
        ))}
        <div className="actions">
          {form.mills.length < 3 ? (
            <Button small icon="plus" onClick={() => setForm((f) => ({ ...f, mills: [...f.mills, blankMill()] }))}>
              Add another mill
            </Button>
          ) : null}
          {form.mills.length > 1 ? (
            <Button small kind="subtle" onClick={() => setForm((f) => ({ ...f, mills: f.mills.slice(0, -1) }))}>
              Remove the last one
            </Button>
          ) : null}
        </div>
      </Card>
      <Card title="Your factory (optional)" sub="Fill in both and you see your own number at once. You can also do it later.">
        <div className="form">
          <Field id="qFuel" label="Fuel you burn">
            <Select id="qFuel" options={boot.options.fuels.map((f) => ({ label: f.name, value: f.key }))} value={form.fuel} onChange={set('fuel')} />
          </Field>
          <Field id="qFuelQty" label={`Tonnes of fuel burned in ${boot.settings.year}`} error={bad('fuelQuantity')}>
            <Input id="qFuelQty" value={form.fuelQuantity} onChange={set('fuelQuantity')} inputMode="decimal" />
          </Field>
          <Field id="qOutput" label={`Tonnes of product made in ${boot.settings.year}`} error={bad('outputT')}>
            <Input id="qOutput" value={form.outputT} onChange={set('outputT')} inputMode="decimal" />
          </Field>
        </div>
      </Card>
      <div className="actions">
        <Button kind="primary" busy={busy} onClick={create}>
          Create the order and Jira tasks
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
};
