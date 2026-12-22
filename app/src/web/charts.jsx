// The same figures as the tiles, drawn. Every bar carries its own number, so colour is never the
// only way to tell the cases apart.

import React, { useState } from 'react';
import { eur, num } from '../frontend/format.js';
import { clean } from './kit.jsx';

const CASES = [
  ['s1', 'No data'],
  ['s2', 'Your data'],
  ['s3', 'If verified'],
];

let lastView = 'numbers'; // kept while the app is open, so the choice follows the person between pages

export const useView = () => {
  const [view, set] = useState(lastView);
  return [
    view,
    (next) => {
      lastView = next;
      set(next);
    },
  ];
};

export const ViewSwitch = ({ view, onChange }) => (
  <div className="switch" role="group" aria-label="Show as">
    {[
      ['numbers', 'Numbers'],
      ['chart', 'Chart'],
    ].map(([value, label]) => (
      <button type="button" key={value} aria-pressed={view === value} onClick={() => onChange(value)}>
        {label}
      </button>
    ))}
  </div>
);

const Bar = ({ series, share, label, value }) => (
  <div className="bar-row" title={`${label}: ${value}`}>
    <span className="bar-name">{label}</span>
    <span className="bar-track">
      <i className={`fill-${series}`} style={{ width: `${Math.max(0.6, Math.min(1, share) * 100)}%` }} />
      <b>{value}</b>
    </span>
  </div>
);

// rows: [{ title, values: [default, now | null, ifVerified | null] }], all on one scale.
export const CostChart = ({ rows }) => {
  const max = Math.max(...rows.flatMap((r) => r.values.filter((x) => x !== null)), 1);
  return (
    <div className="chart" role="group" aria-label="Carbon charge in euro">
      {rows.map((row, i) => (
        <div className="bar-group" key={i}>
          {row.title ? <h3>{row.title}</h3> : null}
          {row.values.map((value, k) => (value === null ? null : <Bar key={CASES[k][0]} series={CASES[k][0]} label={row.labels?.[k] || CASES[k][1]} share={value / max} value={eur(value)} />))}
        </div>
      ))}
    </div>
  );
};

// Where the carbon in one tonne of product comes from: the factory's own fuel and each bought metal.
export const SourceChart = ({ route }) => {
  const parts = [{ name: 'Your own factory', value: route.process.see, basis: route.process.verified ? 'verified' : 'your figures' }, ...route.inputs.map((x) => ({ name: `${clean(x.name)}`, value: x.seeContribution, basis: x.usedDefault ? 'EU default' : 'supplier figure' }))];
  const max = Math.max(...parts.map((x) => x.value), 0.0001);
  return (
    <div className="chart" role="group" aria-label="Where the carbon comes from">
      <h3>Where the carbon comes from</h3>
      <p className="hint">Tonnes of CO₂e in one tonne of product</p>
      {parts.map((x, i) => (
        <Bar key={i} series="mono" label={`${x.name} (${x.basis})`} share={x.value / max} value={`${num(x.value, 2)} t, ${Math.round((x.value / (route.see || 1)) * 100)}%`} />
      ))}
    </div>
  );
};
