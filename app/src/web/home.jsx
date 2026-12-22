// The first screen: the money across all open requests, what to do next, and the requests.

import React, { useState } from 'react';
import { call } from '../frontend/api.js';
import { daysUntil, dueText, eur } from '../frontend/format.js';
import { CostChart, ViewSwitch, useView } from './charts.jsx';
import { Button, Card, Icon, Problem, Warnings, clean } from './kit.jsx';
import { RequestCards } from './requests.jsx';

export const totals = (requests) => {
  const sum = (pick) => requests.reduce((total, r) => total + (pick(r.summary) || 0), 0);
  const withDefault = sum((s) => s.defaultCostEur);
  const withData = sum((s) => (s.ready ? s.nowCostEur : s.defaultCostEur));
  const saved = sum((s) => s.savingNowEur);
  const counts = sum((s) => (s.verified ? s.savingNowEur : 0));
  const possible = sum((s) => (s.savingPotentialEur !== null && s.savingPotentialEur !== undefined ? s.savingPotentialEur - (s.savingNowEur || 0) : 0));
  return { withDefault, withData, saved, counts, possible };
};

export const MoneyStep = ({ tone, label, value, share, note }) => (
  <div className={`step step-${tone}`}>
    <span className="step-label">{label}</span>
    <strong className="money">{value}</strong>
    <span className="meter" aria-hidden="true">
      <i style={{ width: `${Math.max(4, Math.min(100, share * 100))}%` }} />
    </span>
    <span className="step-note">{note}</span>
  </div>
);

const CARBON_NUMBER = 'The charge depends on the carbon number of your product: the CO₂ released to make one tonne of it, including the metal you buy.';

const Welcome = ({ boot, reload, onOpen, goTo }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const loadSample = async () => {
    setBusy(true);
    setError(null);
    const r = await call('loadSample', {});
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    // Stay busy until the new data is here, so a second press cannot load it again.
    await reload();
    setBusy(false);
    if (r.value?.requestId) onOpen(r.value.requestId, { ...r.value, warnings: r.warnings });
    return null;
  };
  const next = !boot.suppliers.length ? ['suppliers', 'Add your first supplier'] : !boot.products.length ? ['products', 'Add your first product'] : ['requests', 'Start a request'];
  return (
    <div className="stack">
      <Problem error={error} />
      <Card title="How Carbon Desk works" sub="Three steps from a buyer's question to a number with proof">
        <p>{CARBON_NUMBER}</p>
        <ol className="how-steps">
          <li>
            <b>1</b>
            <span>Add the mills and traders you buy metal from.</span>
          </li>
          <li>
            <b>2</b>
            <span>Add what you sell to the EU and the metal that goes into it.</span>
          </li>
          <li>
            <b>3</b>
            <span>When a buyer asks, start a request. Jira tasks, supplier links and the EU calculation are made for you.</span>
          </li>
        </ol>
        <div className="actions">
          {boot.access.edit ? (
            <>
              <Button kind="primary" onClick={() => goTo('quick')}>
                Enter your own order
              </Button>
              <Button onClick={() => goTo(next[0])}>{next[1]}</Button>
            </>
          ) : null}
          {boot.access.admin && !boot.sampleLoaded ? (
            <Button busy={busy} onClick={loadSample}>
              Load the sample exporter
            </Button>
          ) : null}
        </div>
        {boot.access.admin && !boot.sampleLoaded ? <p className="hint">{`Want to look around first? The sample adds two suppliers, two products and two requests to ${boot.settings.projectName}. It can be removed in Settings.`}</p> : null}
      </Card>
    </div>
  );
};

const NextSteps = ({ boot, requests, onOpen, goTo }) => {
  const items = [];
  for (const r of requests) {
    if (r.progress.waiting > 0) {
      items.push({
        key: `check-${r.request.id}`,
        tone: 'amber',
        icon: 'alert',
        title: `Check ${r.progress.waiting === 1 ? 'a supplier answer' : `${r.progress.waiting} supplier answers`} for ${clean(r.request.buyerName)}`,
        sub: 'The number changes only after you accept the figure.',
        button: 'Check now',
        go: () => onOpen(r.request.id),
      });
    }
  }
  for (const r of requests) {
    const open = r.progress.total - r.progress.done - r.progress.waiting;
    if (open > 0) {
      items.push({
        key: `due-${r.request.id}`,
        tone: daysUntil(r.request.dueDate) <= 7 ? 'red' : 'blue',
        icon: 'clock',
        title: `${clean(r.request.buyerName)}: ${dueText(r.request.dueDate)}`,
        sub: `${open} ${open === 1 ? 'item of data is' : 'items of data are'} still missing.`,
        button: 'Finish it',
        go: () => onOpen(r.request.id),
      });
    }
  }
  return (
    <Card title="Do this next">
      {items.length ? (
        <ul className="todo">
          {items.slice(0, 4).map((x) => (
            <li key={x.key}>
              <span className={`badge badge-${x.tone}`}>
                <Icon name={x.icon} />
              </span>
              <span className="todo-text">
                <strong>{x.title}</strong>
                <span className="muted">{x.sub}</span>
              </span>
              <Button small kind={x === items[0] ? 'primary' : 'default'} onClick={x.go}>
                {x.button}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="todo-clear">
          <span className="badge badge-green">
            <Icon name="check" />
          </span>
          <span>Nothing is waiting for you right now.</span>
          {boot.access.edit && boot.products.length ? (
            <Button small onClick={() => goTo('requests')}>
              Go to requests
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
};

const chartRows = (requests) =>
  requests.map(({ request, summary: s }) => ({
    title: `${clean(request.buyerName)}, ${clean(request.product.name)}`,
    values: [s.defaultCostEur, s.ready ? s.nowCostEur : null, s.ready && s.savingPotentialEur !== null && s.savingPotentialEur !== undefined ? s.defaultCostEur - s.savingPotentialEur : null],
  }));

export const Home = ({ boot, reload, onOpen, goTo }) => {
  const requests = boot.requests;
  const [view, setView] = useView();
  if (!requests.length) return <Welcome boot={boot} reload={reload} onOpen={onOpen} goTo={goTo} />;
  const t = totals(requests);
  const counted = t.counts > 0.5;
  return (
    <div className="stack">
      <Warnings items={[]} />
      <Card title="Carbon charge on your EU orders" sub={`What your buyers pay the EU for the CO₂ in your goods · ${requests.length} ${requests.length === 1 ? 'request' : 'requests'}`} right={<ViewSwitch view={view} onChange={setView} />}>
        {view === 'chart' ? (
          <CostChart rows={chartRows(requests)} />
        ) : (
        <div className="steps">
          <MoneyStep tone="red" label="If you send no data" value={eur(t.withDefault)} share={1} note="EU default values" />
          <MoneyStep tone="amber" label="With your data so far" value={eur(t.withData)} share={t.withDefault ? t.withData / t.withDefault : 0} note={counted ? `${eur(t.counts)} lower, and it counts today` : `Estimate: ${eur(t.saved)} lower once verified`} />
          {t.possible > 0.5 ? <MoneyStep tone="green" label="If supplier figures are verified" value={eur(t.withData - t.possible)} share={t.withDefault ? (t.withData - t.possible) / t.withDefault : 0} note={`${eur(t.possible)} lower again`} /> : null}
        </div>
        )}
        <p className="hint">{CARBON_NUMBER}</p>
        <details className="explain">
          <summary>What is this charge?</summary>
          <p>Since 2026 the EU charges companies that import steel, aluminium and some other goods for the CO₂ released in making them. The rule is called CBAM. With no figure from you, the EU assumes a high default and your buyer pays more. With your own verified figure your buyer usually pays less. You do not pay this yourself, but your buyer compares suppliers by it.</p>
        </details>
      </Card>
      <NextSteps boot={boot} requests={requests} onOpen={onOpen} goTo={goTo} />
      <div className="section-head">
        <h2>Buyer requests</h2>
        <div className="actions">
          {boot.access.edit ? (
            <Button small icon="plus" onClick={() => goTo('quick')}>
              Your own order
            </Button>
          ) : null}
          <Button small onClick={() => goTo('requests')}>
            See all
          </Button>
        </div>
      </div>
      <RequestCards requests={requests} onOpen={onOpen} />
    </div>
  );
};
