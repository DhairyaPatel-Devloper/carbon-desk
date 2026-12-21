// The Carbon Desk panel on a Jira work item: what this item is in the carbon request, and where it stands.

import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Lozenge, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { call } from './api.js';
import { dateText, dueText, eur, num } from './format.js';
import { Counts, Problem, Progress, Row, Stat, TaskStatus } from './ui.jsx';

const Panel = () => {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    call('issuePanel', {}).then((r) => setState(r.ok ? { view: r.value } : { error: r.error }));
  }, []);

  if (state.loading) return <Spinner label="Loading" />;
  if (state.error) return <Problem error={state.error} title="Carbon Desk" />;
  if (!state.view) {
    return <Text color="color.text.subtle">This work item is not part of a carbon request. Requests are started in Apps, Carbon Desk.</Text>;
  }

  const { request, tasks, result, progress, taskId } = state.view;
  const task = taskId ? tasks.find((x) => x.id === taskId) : null;
  const ready = result.ready;

  return (
    <Stack space="space.150">
      <Row>
        <Text weight="bold">{`${request.buyerName}: ${num(request.quantityT, 3)} t ${request.product.name} (${request.year})`}</Text>
        <Progress progress={progress} />
        <Text color="color.text.subtle">{`Due ${dateText(request.dueDate)} (${dueText(request.dueDate)})`}</Text>
      </Row>
      {task ? (
        <Stack space="space.050">
          <Row>
            <Text>This task:</Text>
            <TaskStatus status={task.status} />
            {task.kind === 'supplier' ? <Counts kind={task.counts} /> : null}
            {(task.proofs || []).filter((x) => !x.stale).length ? <Lozenge appearance="new">{`${task.proofs.filter((x) => !x.stale).length} proof file${task.proofs.filter((x) => !x.stale).length === 1 ? '' : 's'} attached`}</Lozenge> : null}
          </Row>
          {task.kind === 'fuel' && task.data ? <Text>{`Fuel entered: ${num(task.data.tCO2, 3)} t CO2 with the official factors.`}</Text> : null}
          {task.kind === 'production' && task.data ? <Text>{`Production entered: ${num(task.data.outputT, 3)} t.`}</Text> : null}
          {task.kind === 'supplier' && task.data?.answer === 'number' ? <Text>{`${task.supplierName} reported ${num(task.data.see, 4)} t CO2e per tonne${task.data.verified ? ', verified according to them' : ', not verified'}.`}</Text> : null}
          {task.kind === 'supplier' && task.data?.answer === 'no_number' ? <Text>{`${task.supplierName} does not have this number.`}</Text> : null}
          {task.status === 'open' ? <Text color="color.text.subtle">{task.kind === 'supplier' ? 'Send the supplier their private link from Apps, Carbon Desk, this request.' : 'Enter the figures in Apps, Carbon Desk, this request.'}</Text> : null}
          {task.status === 'submitted' ? <Text color="color.text.subtle">Check the answer and the proof, then accept or return it in Apps, Carbon Desk.</Text> : null}
        </Stack>
      ) : null}
      {result.default ? (
        <Row>
          <Stat label="With no data (EU default)" value={eur(result.default.costEur)} hint={`${eur(result.default.costPerTonneEur, 2)} per tonne`} />
          {ready ? <Stat label={result.countsToday ? 'Declarable today (verified)' : 'With your data (estimate)'} value={eur(result.declarable.costEur)} hint={`${eur(result.declarable.costPerTonneEur, 2)} per tonne`} /> : null}
          {ready ? <Stat label={result.countsToday ? 'Saved for the buyer' : 'Below the EU default'} value={eur(result.savingNow.totalEur)} hint={result.countsToday ? null : 'counts once your own data is verified'} /> : null}
        </Row>
      ) : null}
      {!ready && result.missing && result.missing.length ? (
        <SectionMessage appearance="information" title="Still needed for your own number">
          <Stack space="space.050">
            {result.missing.map((m) => <Text key={m.kind}>{m.what}</Text>)}
          </Stack>
        </SectionMessage>
      ) : null}
      <Text size="small" color="color.text.subtlest">Open Apps, Carbon Desk for the full calculation, actions and supplier links.</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <Panel />
  </React.StrictMode>
);
