// The Carbon Desk panel on a Jira work item: what this item is in the carbon request, and where it stands.

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { call } from '../frontend/api.js';
import { dateText, eur, num } from '../frontend/format.js';
import { startTheme } from './bridge.js';
import { MoneyStep } from './home.jsx';
import { Banner, Chip, Loading, Problem, ProgressBar, clean } from './kit.jsx';
import { taskName } from './request.jsx';
import { DueChip } from './requests.jsx';

const Panel = () => {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    call('issuePanel', {}).then((r) => setState(r.ok ? { view: r.value } : { error: r.error }));
  }, []);

  if (state.loading) return <Loading label="Loading" />;
  if (state.error) return <Problem error={state.error} title="Carbon Desk" />;
  if (!state.view) return <p className="muted">This work item is not part of a carbon request. Requests are started in Apps, Carbon Desk.</p>;

  const { request, tasks, result, progress, taskId } = state.view;
  const task = taskId ? tasks.find((x) => x.id === taskId) : null;
  const ready = result.ready;
  const def = result.default;
  const proofs = (task?.proofs || []).filter((x) => !x.stale).length;

  return (
    <div className="stack-s">
      <div className="req-top">
        <div>
          <h3>{clean(request.buyerName)}</h3>
          <p className="muted">{`${num(request.quantityT, 3)} t ${clean(request.product.name)} · ${request.year} · due ${dateText(request.dueDate)}`}</p>
        </div>
        <div className="chips">
          {request.sample ? <Chip tone="purple">Sample</Chip> : null}
          <DueChip date={request.dueDate} done={progress.total > 0 && progress.done === progress.total} />
        </div>
      </div>
      <ProgressBar progress={progress} />
      {task ? (
        <Banner tone={task.status === 'accepted' ? 'ok' : task.status === 'submitted' ? 'warn' : 'info'} title={`This task: ${taskName(task, request)} · ${task.status === 'accepted' ? 'Done' : task.status === 'submitted' ? 'Waiting for your check' : 'To do'}`}>
          {task.kind === 'fuel' && task.data ? <p>{`Fuel entered: ${num(task.data.tCO2, 3)} t CO2 with the official factors.`}</p> : null}
          {task.kind === 'production' && task.data ? <p>{`Production entered: ${num(task.data.outputT, 3)} t.`}</p> : null}
          {task.kind === 'supplier' && task.data?.answer === 'number' ? <p>{`${clean(task.supplierName)} reported ${num(task.data.see, 4)} t CO2e per tonne${task.data.verified ? ', verified according to them' : ', not verified'}.`}</p> : null}
          {task.kind === 'supplier' && task.data?.answer === 'no_number' ? <p>{`${clean(task.supplierName)} does not have this number.`}</p> : null}
          {proofs ? <p>{`${proofs} proof file${proofs === 1 ? '' : 's'} attached.`}</p> : null}
          {task.status === 'open' ? <p>{task.kind === 'supplier' ? 'Send the supplier their private link from Apps, Carbon Desk, this request.' : 'Enter the figures in Apps, Carbon Desk, this request.'}</p> : null}
          {task.status === 'submitted' ? <p>Check the answer and the proof, then accept or return it in Apps, Carbon Desk.</p> : null}
        </Banner>
      ) : null}
      {def ? (
        <div className="steps">
          <MoneyStep tone="red" label="With no data (EU default)" value={eur(def.costEur)} share={1} note={`${eur(def.costPerTonneEur, 2)} per tonne`} />
          {ready ? <MoneyStep tone={result.countsToday ? 'green' : 'amber'} label={result.countsToday ? 'Declarable today (verified)' : 'With your data (estimate)'} value={eur(result.declarable.costEur)} share={def.costEur ? result.declarable.costEur / def.costEur : 0} note={result.countsToday ? `${eur(result.savingNow.totalEur)} saved` : `${eur(result.savingNow.totalEur)} lower once verified`} /> : null}
        </div>
      ) : null}
      {!ready && result.missing && result.missing.length ? (
        <Banner tone="info" title="Still needed for your own number">
          {result.missing.map((m) => (
            <p key={m.kind}>{clean(m.what)}</p>
          ))}
        </Banner>
      ) : null}
      <p className="hint">Open Apps, Carbon Desk for the full calculation, actions and supplier links.</p>
    </div>
  );
};

startTheme();
createRoot(document.getElementById('root')).render(
  <main className="app app-panel">
    <Panel />
  </main>
);
