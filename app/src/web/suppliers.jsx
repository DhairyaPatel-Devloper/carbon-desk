// The exporter's metal suppliers.

import React, { useState } from 'react';
import { call } from '../frontend/api.js';
import { Button, Card, Chip, Empty, Field, Input, PageHead, Problem, Select, clean } from './kit.jsx';

const EMPTY = { name: '', contactName: '', email: '', phone: '', country: '' };

export const Suppliers = ({ boot, reload }) => {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const canEdit = boot.access.edit;
  const countries = boot.options.countries.map((c) => ({ label: c, value: c }));
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const bad = (field) => (error?.field === field ? error.message : null);

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await call('saveSupplier', form);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    await reload();
    setBusy(false);
    return setForm(null);
  };
  const remove = async (id) => {
    setError(null);
    setBusy(true);
    const r = await call('deleteSupplier', { id });
    if (r.ok) await reload();
    else setError(r.error);
    setBusy(false);
    setConfirmId(null);
  };

  if (form) {
    return (
      <div className="stack">
        <PageHead title={form.id ? 'Edit supplier' : 'Add a supplier'} />
        <Problem error={error} />
        <Card>
          <div className="form">
            <Field id="supName" label="Supplier name" error={bad('name')}>
              <Input id="supName" value={form.name} onChange={set('name')} placeholder="Mill or trader" />
            </Field>
            <Field id="supCountry" label="Country of the plant" hint="If the supplier gives no figure, the EU default for this country applies.">
              <Select id="supCountry" options={countries} value={form.country} onChange={set('country')} placeholder="Choose a country" />
            </Field>
            <Field id="supContact" label="Contact person (optional)">
              <Input id="supContact" value={form.contactName} onChange={set('contactName')} />
            </Field>
            <Field id="supPhone" label="Phone (optional)" error={bad('phone')}>
              <Input id="supPhone" value={form.phone} onChange={set('phone')} inputMode="tel" />
            </Field>
            <Field id="supEmail" label="Email (optional)" error={bad('email')}>
              <Input id="supEmail" value={form.email} onChange={set('email')} inputMode="email" />
            </Field>
          </div>
          <div className="actions">
            <Button kind="primary" busy={busy} onClick={save}>
              Save supplier
            </Button>
            <Button
              onClick={() => {
                setForm(null);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHead title="Suppliers" sub="The mills and traders you buy metal from. Each gets a private link to send their carbon figure.">
        {canEdit ? (
          <Button
            kind="primary"
            icon="plus"
            onClick={() => {
              setError(null);
              setForm({ ...EMPTY });
            }}
          >
            Add supplier
          </Button>
        ) : null}
      </PageHead>
      <Problem error={error} />
      {boot.suppliers.length ? (
        <div className="grid">
          {boot.suppliers.map((s) => (
            <article className="card item" key={s.id}>
              <div className="req-top">
                <div>
                  <h3>{clean(s.name)}</h3>
                  <p className="muted">{s.country}</p>
                </div>
                {s.sample ? <Chip tone="purple">Sample</Chip> : null}
              </div>
              <p>{[clean(s.contactName), s.phone, s.email].filter(Boolean).join(', ') || 'No contact saved'}</p>
              {canEdit ? (
                <div className="actions">
                  <Button
                    small
                    onClick={() => {
                      setError(null);
                      setForm({ ...EMPTY, ...s });
                    }}
                  >
                    Edit
                  </Button>
                  {confirmId === s.id ? (
                    <>
                      <Button
                        small
                        kind="danger"
                        busy={busy}
                        onClick={() => remove(s.id)}
                      >
                        Yes, remove
                      </Button>
                      <Button small onClick={() => setConfirmId(null)}>
                        Keep
                      </Button>
                    </>
                  ) : (
                    <Button small kind="subtle" onClick={() => setConfirmId(s.id)}>
                      Remove
                    </Button>
                  )}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <Card>
          <Empty title="No suppliers yet" text="Add the mills and traders you buy metal from." />
        </Card>
      )}
    </div>
  );
};
