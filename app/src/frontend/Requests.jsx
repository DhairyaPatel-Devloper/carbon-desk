// The list of buyer requests and the form that starts a new one.

import React, { useState } from 'react';
import { Button, DatePicker, DynamicTable, EmptyState, Heading, LoadingButton, Select, Stack, Text, TextArea, Textfield } from '@forge/react';
import { call } from './api.js';
import { dateText, dueText, eur, num, option } from './format.js';
import { Field, Problem, Progress, Row } from './ui.jsx';

export const requestRows = (requests, onOpen) =>
  requests.map(({ request, progress, summary }) => ({
    key: request.id,
    cells: [
      { key: 'buyer', content: <Text weight="medium">{request.buyerName}</Text> },
      { key: 'product', content: <Text>{`${num(request.quantityT, 3)} t ${request.product.name}`}</Text> },
      { key: 'due', content: <Text>{`${dateText(request.dueDate)} (${dueText(request.dueDate)})`}</Text> },
      { key: 'progress', content: <Progress progress={progress} /> },
      { key: 'default', content: <Text>{eur(summary.defaultCostEur)}</Text> },
      { key: 'now', content: <Text>{summary.ready ? `${eur(summary.nowCostEur)}${summary.verified ? '' : ' (estimate)'}` : request.product.actualSupported === false ? 'EU default only' : 'data missing'}</Text> },
      { key: 'saved', content: <Text weight="medium">{summary.ready ? eur(summary.savingNowEur) : ''}</Text> },
      { key: 'open', content: <Button spacing="compact" onClick={() => onOpen(request.id)}>Open</Button> },
    ],
  }));

export const REQUEST_HEAD = {
  cells: [
    { key: 'buyer', content: 'Buyer' },
    { key: 'product', content: 'Order' },
    { key: 'due', content: 'Due' },
    { key: 'progress', content: 'Data' },
    { key: 'default', content: 'Cost with EU default' },
    { key: 'now', content: 'Cost with your data' },
    { key: 'saved', content: 'Below the EU default' },
    { key: 'open', content: '' },
  ],
};

export const NewRequest = ({ boot, onCreated, onCancel }) => {
  const [form, setForm] = useState({ buyerName: '', buyerRef: '', productId: boot.products[0]?.id || '', quantityT: '', year: boot.settings.year, dueDate: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const products = boot.products.map((p) => ({ label: `${p.name} (CN ${p.cn})`, value: p.id }));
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
    <Stack space="space.200">
      <Heading size="small">New request from a buyer</Heading>
      <Text color="color.text.subtle">Carbon Desk creates one Jira work item for the request and one task for each person or supplier who holds a piece of the data.</Text>
      <Problem error={error} />
      <Row>
        <Field id="buyerName" label="Buyer (the EU importer)" error={error?.field === 'buyerName' ? error.message : null}>
          <Textfield id="buyerName" value={form.buyerName} onChange={(e) => set('buyerName')(e.target.value)} placeholder="For example Nordbolt GmbH" />
        </Field>
        <Field id="buyerRef" label="Their reference (optional)">
          <Textfield id="buyerRef" value={form.buyerRef} onChange={(e) => set('buyerRef')(e.target.value)} placeholder="PO number" />
        </Field>
      </Row>
      <Row>
        <Field id="productId" label="Product" error={error?.field === 'productId' ? error.message : null}>
          <Select inputId="productId" options={products} value={option(products, form.productId)} onChange={(o) => set('productId')(o ? o.value : '')} placeholder="Choose a product" />
        </Field>
        <Field id="quantityT" label="Quantity (tonnes)" error={error?.field === 'quantityT' ? error.message : null}>
          <Textfield id="quantityT" value={form.quantityT} onChange={(e) => set('quantityT')(e.target.value)} placeholder="100" />
        </Field>
        <Field id="year" label="Year of production">
          <Select inputId="year" options={years} value={option(years, form.year)} onChange={(o) => set('year')(o ? o.value : form.year)} />
        </Field>
      </Row>
      <Row>
        <Field id="dueDate" label="Answer needed by" error={error?.field === 'dueDate' ? error.message : null}>
          <DatePicker id="dueDate" value={form.dueDate} onChange={(value) => set('dueDate')(value || '')} />
        </Field>
      </Row>
      <Field id="note" label="Note for your team (optional)">
        <TextArea id="note" value={form.note} onChange={(e) => set('note')(e.target.value)} minimumRows={2} />
      </Field>
      <Row>
        <LoadingButton appearance="primary" isLoading={busy} onClick={create}>Create request and Jira tasks</LoadingButton>
        <Button onClick={onCancel}>Cancel</Button>
      </Row>
    </Stack>
  );
};

export const Requests = ({ boot, onOpen, onNew }) => {
  const canEdit = boot.access.edit;
  return (
    <Stack space="space.200">
      <Row>
        <Heading size="small">Requests from buyers</Heading>
        {canEdit && boot.products.length ? <Button appearance="primary" onClick={onNew}>New request</Button> : null}
      </Row>
      {boot.requests.length ? (
        <DynamicTable label="Requests" head={REQUEST_HEAD} rows={requestRows(boot.requests, onOpen)} />
      ) : (
        <EmptyState
          header="No requests yet"
          description={boot.products.length ? 'When a buyer asks for your carbon number, start a request here. Carbon Desk creates the Jira work and the supplier links.' : 'Add a supplier and a product first. Then you can start a request when a buyer asks for your carbon number.'}
        />
      )}
    </Stack>
  );
};
