// The first screen: where things stand across all requests, and what needs attention.

import React, { useState } from 'react';
import { BarChart, Button, DynamicTable, Heading, LoadingButton, SectionMessage, Stack, Text } from '@forge/react';
import { call } from './api.js';
import { daysUntil, eur } from './format.js';
import { REQUEST_HEAD, requestRows } from './Requests.jsx';
import { Card, Problem, Row, Stat, Warnings } from './ui.jsx';

export const Overview = ({ boot, reload, onOpen, goTo }) => {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const requests = boot.requests;

  const sample = async (name) => {
    setBusy(name);
    setError(null);
    const r = await call(name, {});
    setBusy(null);
    if (!r.ok) return setError(r.error);
    setWarnings(r.warnings || []);
    await reload();
    if (name === 'loadSample' && r.value?.requestId) onOpen(r.value.requestId, r.value);
    return null;
  };

  if (!requests.length) {
    return (
      <Stack space="space.300">
        <Problem error={error} />
        <SectionMessage appearance="information" title="How Carbon Desk works">
          <Stack space="space.050">
            <Text>1. Add the mills and traders you buy metal from (Suppliers).</Text>
            <Text>2. Add what you sell to the EU and the metal that goes into it (Products).</Text>
            <Text>3. When a buyer asks for your carbon number, start a request. Carbon Desk creates the Jira tasks, gives each supplier a private link, and calculates the number with the EU method.</Text>
          </Stack>
        </SectionMessage>
        <Row>
          {boot.access.edit ? (
            <Button appearance="primary" onClick={() => goTo(!boot.suppliers.length ? 'suppliers' : !boot.products.length ? 'products' : 'requests')}>
              {!boot.suppliers.length ? 'Add your first supplier' : !boot.products.length ? 'Add your first product' : 'Start a request'}
            </Button>
          ) : null}
          {boot.access.admin && !boot.sampleLoaded ? <LoadingButton isLoading={busy === 'loadSample'} onClick={() => sample('loadSample')}>Load the sample exporter</LoadingButton> : null}
        </Row>
        {boot.access.admin && !boot.sampleLoaded ? (
          <Text size="small" color="color.text.subtle">
            {`The sample adds two suppliers, two products and two requests, and creates their work items in ${boot.settings.projectName}. Everything is labelled "(sample)" and can be removed from Settings.`}
          </Text>
        ) : null}
      </Stack>
    );
  }

  const sum = (pick) => requests.reduce((total, r) => total + (pick(r.summary) || 0), 0);
  const withDefault = sum((s) => s.defaultCostEur);
  const withData = sum((s) => (s.ready ? s.nowCostEur : s.defaultCostEur));
  const saved = sum((s) => s.savingNowEur);
  const counts = sum((s) => (s.verified ? s.savingNowEur : 0));
  const possible = sum((s) => (s.savingPotentialEur !== null && s.savingPotentialEur !== undefined ? s.savingPotentialEur - (s.savingNowEur || 0) : 0));
  const toCheck = requests.filter((r) => r.progress.waiting > 0);
  const urgent = requests.filter((r) => r.progress.done < r.progress.total && daysUntil(r.request.dueDate) <= 7);
  const chart = requests.flatMap((r) => {
    const label = `${r.request.buyerName.replace(' (sample)', '')} (${r.request.issueKey})`;
    return [
      { request: label, eur: Math.round(r.summary.defaultCostEur || 0), kind: 'With EU default' },
      { request: label, eur: Math.round(r.summary.ready ? r.summary.nowCostEur : r.summary.defaultCostEur || 0), kind: 'With your data' },
    ];
  });

  return (
    <Stack space="space.300">
      <Problem error={error} />
      <Warnings items={warnings} />
      <Row>
        <Stat label="Open requests" value={String(requests.length)} hint={urgent.length ? `${urgent.length} due within a week or late` : 'none due this week'} />
        <Stat label="Carbon cost with EU default values" value={eur(withDefault)} hint="what buyers pay with no data from you" />
        <Stat label="Carbon cost with your data" value={eur(withData)} hint="estimate from what has been collected so far" />
        <Stat label="Below the EU default" value={eur(saved)} hint={counts > 0.5 ? `${eur(counts)} of it counts today (your data is verified)` : 'counts once your own data is verified'} />
        {possible > 0.5 ? <Stat label="More if supplier figures are verified" value={eur(possible)} hint="supplier answers waiting for a verifier's report" /> : null}
      </Row>
      {toCheck.length ? (
        <SectionMessage appearance="warning" title="Supplier answers waiting for your check">
          <Stack space="space.100">
            {toCheck.map((r) => (
              <Row key={r.request.id}>
                <Text>{`${r.request.buyerName}: ${r.progress.waiting} answer${r.progress.waiting === 1 ? '' : 's'} to check`}</Text>
                <Button spacing="compact" onClick={() => onOpen(r.request.id)}>Open</Button>
              </Row>
            ))}
          </Stack>
        </SectionMessage>
      ) : null}
      <Card>
        <BarChart data={chart} xAccessor="request" yAccessor="eur" colorAccessor="kind" title="Carbon cost per request (EUR)" height={300} />
      </Card>
      <Heading size="small">Requests</Heading>
      <DynamicTable label="Requests" head={REQUEST_HEAD} rows={requestRows(requests, onOpen)} />
    </Stack>
  );
};
