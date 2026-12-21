// The exporter's metal suppliers.

import React, { useState } from 'react';
import { Button, DynamicTable, EmptyState, Heading, LoadingButton, Select, Stack, Text, Textfield } from '@forge/react';
import { call } from './api.js';
import { option } from './format.js';
import { Field, Problem, Row } from './ui.jsx';

const EMPTY = { name: '', contactName: '', email: '', phone: '', country: '' };

export const Suppliers = ({ boot, reload }) => {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const canEdit = boot.access.edit;
  const countries = boot.options.countries.map((c) => ({ label: c, value: c }));
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await call('saveSupplier', form);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setForm(null);
    return reload();
  };
  const remove = async (id) => {
    setError(null);
    const r = await call('deleteSupplier', { id });
    if (!r.ok) return setError(r.error);
    return reload();
  };

  if (form) {
    return (
      <Stack space="space.200">
        <Heading size="small">{form.id ? 'Edit supplier' : 'Add a supplier'}</Heading>
        <Problem error={error} />
        <Row>
          <Field id="supName" label="Supplier name" error={error?.field === 'name' ? error.message : null}>
            <Textfield id="supName" value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="Mill or trader" />
          </Field>
          <Field id="supCountry" label="Country of the plant" help="Used when the supplier gives no figure: the EU default for this country applies.">
            <Select inputId="supCountry" options={countries} value={option(countries, form.country)} onChange={(o) => set('country')(o ? o.value : '')} placeholder="Choose a country" />
          </Field>
        </Row>
        <Row>
          <Field id="supContact" label="Contact person (optional)">
            <Textfield id="supContact" value={form.contactName} onChange={(e) => set('contactName')(e.target.value)} />
          </Field>
          <Field id="supPhone" label="Phone (optional)" error={error?.field === 'phone' ? error.message : null}>
            <Textfield id="supPhone" value={form.phone} onChange={(e) => set('phone')(e.target.value)} />
          </Field>
          <Field id="supEmail" label="Email (optional)" error={error?.field === 'email' ? error.message : null}>
            <Textfield id="supEmail" value={form.email} onChange={(e) => set('email')(e.target.value)} />
          </Field>
        </Row>
        <Row>
          <LoadingButton appearance="primary" isLoading={busy} onClick={save}>
            Save supplier
          </LoadingButton>
          <Button onClick={() => { setForm(null); setError(null); }}>Cancel</Button>
        </Row>
      </Stack>
    );
  }

  const rows = boot.suppliers.map((s) => ({
    key: s.id,
    cells: [
      { key: 'name', content: <Text weight="medium">{s.name}</Text> },
      { key: 'country', content: <Text>{s.country}</Text> },
      { key: 'contact', content: <Text>{[s.contactName, s.phone, s.email].filter(Boolean).join(', ') || 'No contact saved'}</Text> },
      {
        key: 'actions',
        content: canEdit ? (
          <Row>
            <Button spacing="compact" onClick={() => { setError(null); setForm({ ...EMPTY, ...s }); }}>Edit</Button>
            {confirmId === s.id ? (
              <>
                <Button spacing="compact" appearance="danger" onClick={() => { setConfirmId(null); remove(s.id); }}>Yes, remove</Button>
                <Button spacing="compact" onClick={() => setConfirmId(null)}>Keep</Button>
              </>
            ) : (
              <Button spacing="compact" appearance="subtle" onClick={() => setConfirmId(s.id)}>Remove</Button>
            )}
          </Row>
        ) : null,
      },
    ],
  }));

  return (
    <Stack space="space.200">
      <Row>
        <Heading size="small">Suppliers</Heading>
        {canEdit ? <Button appearance="primary" onClick={() => { setError(null); setForm({ ...EMPTY }); }}>Add supplier</Button> : null}
      </Row>
      <Problem error={error} />
      {rows.length ? (
        <DynamicTable
          label="Suppliers"
          head={{ cells: [{ key: 'name', content: 'Supplier' }, { key: 'country', content: 'Country' }, { key: 'contact', content: 'Contact' }, { key: 'actions', content: '' }] }}
          rows={rows}
        />
      ) : (
        <EmptyState header="No suppliers yet" description="Add the mills and traders you buy metal from. Each one gets a private link to send their carbon figure and proof." />
      )}
    </Stack>
  );
};
