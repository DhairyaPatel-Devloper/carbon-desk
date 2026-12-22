// The buyer requests as cards, and the form that starts a new one.

import React, { useState } from 'react';
import { call } from '../frontend/api.js';
import { dateText, daysUntil, dueText, eur, num } from '../frontend/format.js';
import { saveFile } from './bridge.js';
import { Area, Button, Card, Chip, Empty, Field, Input, PageHead, Problem, ProgressBar, Select, clean } from './kit.jsx';

export const DueChip = ({ date, done = false }) => {
  const days = daysUntil(date);
  return <Chip tone={done ? 'neutral' : days <= 7 ? 'red' : days <= 14 ? 'amber' : 'neutral'}>{done ? `Due ${dateText(date)}` : dueText(date)}</Chip>;
};

const ReportButton = ({ id }) => {
  const [state, setState] = useState(null);
  const get = async () => {
    setState('busy');
    const r = await call('downloadReport', { requestId: id });
    if (r.ok) saveFile(r.value.name, r.value.base64);
    setState(r.ok ? null : 'failed');
  };
  return (
    <Button busy={state === 'busy'} onClick={get}>
      {state === 'failed' ? 'Report failed, try again' : 'Report (PDF)'}
    </Button>
  );
};

export const RequestCards = ({ requests, onOpen }) => (
  <div className="grid">
    {requests.map(({ request, progress, summary }) => (
      <article className="card req" key={request.id}>
        <div className="req-top">
          <div>
            <h3>{clean(request.buyerName)}</h3>
            <p className="muted">{`${num(request.quantityT, 3)} t ${clean(request.product.name)}`}</p>
          </div>
          <div className="chips">
            {request.sample ? <Chip tone="purple">Sample</Chip> : null}
            <DueChip date={request.dueDate} done={progress.total > 0 && progress.done === progress.total} />
          </div>
        </div>
        <ProgressBar progress={progress} />
        <div className="pair">
          <div>
            <span>No data</span>
            <strong className="money money-red">{eur(summary.defaultCostEur)}</strong>
          </div>
          <div>
            <span>{summary.ready ? (summary.verified ? 'Your data, counts today' : 'Your data (estimate)') : 'Your data'}</span>
            {summary.ready ? (
              <strong className={`money ${summary.verified ? 'money-green' : 'money-amber'}`}>{eur(summary.nowCostEur)}</strong>
            ) : (
              <strong className="money money-none">{request.product.actualSupported === false ? 'EU default only' : 'Data missing'}</strong>
            )}
          </div>
        </div>
        <div className="actions">
          <Button onClick={() => onOpen(request.id)}>Open</Button>
          <ReportButton id={request.id} />
        </div>
      </article>
    ))}
  </div>
);

export const NewRequest = ({ boot, onCreated, onCancel }) => {
  const [form, setForm] = useState({ buyerName: '', buyerRef: '', productId: boot.products[0]?.id || '', quantityT: '', year: boot.settings.year, dueDate: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const bad = (field) => (error?.field === field ? error.message : null);
  const products = boot.products.map((p) => ({ label: `${clean(p.name)} (CN ${p.cn})`, value: p.id }));
  const years = boot.options.years.map((y) => ({ label: String(y), value: y }));

  const create = async () => {
    setBusy(true);
    setError(null);
    const r = await call('createRequest', form);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    return onCreated(r.value, r.warnings || []);
  };

  return (
    <div className="stack">
      <PageHead title="New request from a buyer" sub="One Jira work item for the request, and one task for each piece of data." />
      <Problem error={error} />
      <Card>
        <div className="form">
          <Field id="buyerName" label="Buyer (the EU importer)" error={bad('buyerName')}>
            <Input id="buyerName" value={form.buyerName} onChange={set('buyerName')} placeholder="For example Nordbolt GmbH" />
          </Field>
          <Field id="buyerRef" label="Their reference (optional)">
            <Input id="buyerRef" value={form.buyerRef} onChange={set('buyerRef')} placeholder="PO number" />
          </Field>
          <Field id="productId" label="Product" error={bad('productId')}>
            <Select id="productId" options={products} value={form.productId} onChange={set('productId')} placeholder="Choose a product" />
          </Field>
          <Field id="quantityT" label="Quantity (tonnes)" error={bad('quantityT')}>
            <Input id="quantityT" value={form.quantityT} onChange={set('quantityT')} placeholder="100" inputMode="decimal" />
          </Field>
          <Field id="year" label="Year of production">
            <Select id="year" options={years} value={form.year} onChange={set('year')} />
          </Field>
          <Field id="dueDate" label="Answer needed by" error={bad('dueDate')}>
            <input id="dueDate" type="date" value={form.dueDate} onChange={(e) => set('dueDate')(e.target.value)} />
          </Field>
          <Field id="note" label="Note for your team (optional)" wide>
            <Area id="note" value={form.note} onChange={set('note')} rows={2} />
          </Field>
        </div>
        <div className="actions">
          <Button kind="primary" busy={busy} onClick={create}>
            Create request and Jira tasks
          </Button>
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      </Card>
    </div>
  );
};

export const Requests = ({ boot, onOpen, onNew }) => (
  <div className="stack">
    <PageHead title="Requests from buyers" sub="A buyer asks for your carbon number. Each request collects the data and proof for it.">
      {boot.access.edit && boot.products.length ? (
        <Button kind="primary" icon="plus" onClick={onNew}>
          New request
        </Button>
      ) : null}
    </PageHead>
    {boot.requests.length ? (
      <RequestCards requests={boot.requests} onOpen={onOpen} />
    ) : (
      <Card>
        <Empty title="No requests yet" text={boot.products.length ? 'When a buyer asks for your carbon number, start a request here.' : 'Add a supplier and a product first. Then start a request when a buyer asks for your carbon number.'} />
      </Card>
    )}
  </div>
);
