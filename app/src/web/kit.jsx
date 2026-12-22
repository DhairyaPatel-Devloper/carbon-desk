// Small building blocks shared by every screen.

import React, { useState } from 'react';
import { copyText, openIssue } from './bridge.js';

// "(sample)" is part of the stored names. On screen it is shown once as a tag instead.
export const clean = (text) => String(text ?? '').replace(/\s*\(sample\)/gi, '');

const PATHS = {
  check: 'M5 12.5l4.2 4.2L19 7',
  alert: 'M12 5v9M12 18.5v.5',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  dot: 'M8 12h8',
  right: 'M5 12h14M13 6l6 6-6 6',
  left: 'M19 12H5M11 6l-6 6 6 6',
  down: 'M6 9l6 6 6-6',
  refresh: 'M20 11a8 8 0 10-2.3 6M20 5v6h-6',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  plug: 'M9 3v5M15 3v5M7 8h10v3a5 5 0 01-10 0zM12 16v5',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  plus: 'M12 5v14M5 12h14',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
};

export const Icon = ({ name, size = 18 }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={PATHS[name]} />
  </svg>
);

export const Logo = () => (
  <svg className="logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <rect width="48" height="48" rx="11" fill="#0C66E4" />
    <path d="M32.5 16.5a11.2 11.2 0 1 0 0 15" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    <path d="M25 24.5l4.2 4.2 8-8.4" fill="none" stroke="#7EE2B8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Button = ({ kind = 'default', busy = false, small = false, block = false, icon, children, ...rest }) => (
  <button type="button" className={`btn btn-${kind}${small ? ' btn-small' : ''}${block ? ' btn-block' : ''}`} disabled={busy || rest.disabled} aria-busy={busy || undefined} {...rest}>
    {busy ? <span className="spin" aria-hidden="true" /> : icon ? <Icon name={icon} size={16} /> : null}
    <span>{children}</span>
  </button>
);

export const IssueLink = ({ issueKey, children }) => (
  <button type="button" className="link" onClick={() => openIssue(issueKey)}>
    <span>{children || issueKey}</span>
    <Icon name="out" size={13} />
  </button>
);

export const Chip = ({ tone = 'neutral', children }) => <span className={`chip chip-${tone}`}>{children}</span>;

export const Card = ({ title, sub, right, children, className = '', tone }) => (
  <section className={`card${tone ? ` card-${tone}` : ''} ${className}`}>
    {title || right ? (
      <header className="card-head">
        <div>
          {title ? <h2>{title}</h2> : null}
          {sub ? <p className="muted">{sub}</p> : null}
        </div>
        {right ? <div className="card-right">{right}</div> : null}
      </header>
    ) : null}
    {children}
  </section>
);

export const Banner = ({ tone = 'info', title, children }) => (
  <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
    {title ? <strong>{title}</strong> : null}
    {children ? <div>{children}</div> : null}
  </div>
);

export const Problem = ({ error, title = 'That did not work' }) =>
  error ? (
    <Banner tone="error" title={title}>
      {error.message || String(error)}
    </Banner>
  ) : null;

export const Warnings = ({ items, title = 'Please note' }) =>
  items && items.length ? (
    <Banner tone="warn" title={title}>
      {items.map((w, i) => (
        <p key={i}>{w}</p>
      ))}
    </Banner>
  ) : null;

export const Field = ({ id, label, hint, error, children, wide = false }) => (
  <div className={`field${error ? ' field-bad' : ''}${wide ? ' field-wide' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {children}
    {error ? (
      <p className="field-error" role="alert">
        {error}
      </p>
    ) : hint ? (
      <p className="hint">{hint}</p>
    ) : null}
  </div>
);

export const Input = ({ value, onChange, ...rest }) => <input type="text" value={value ?? ''} onChange={(e) => onChange && onChange(e.target.value)} {...rest} />;

export const Area = ({ value, onChange, ...rest }) => <textarea value={value ?? ''} onChange={(e) => onChange && onChange(e.target.value)} {...rest} />;

// options: [{ label, value }]. The chosen value is handed back with its own type (text or number).
export const Select = ({ options, value, onChange, placeholder, ...rest }) => (
  <select value={value === undefined || value === null ? '' : String(value)} onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value)?.value ?? '')} {...rest}>
    {placeholder ? (
      <option value="" disabled>
        {placeholder}
      </option>
    ) : null}
    {options.map((o) => (
      <option key={o.value} value={String(o.value)}>
        {o.label}
      </option>
    ))}
  </select>
);

export const Check = ({ checked, onChange, children }) => (
  <label className="check">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{children}</span>
  </label>
);

export const ProgressBar = ({ progress }) => {
  if (!progress.total) return <Chip>EU default only</Chip>;
  const done = (progress.done / progress.total) * 100;
  const waiting = (progress.waiting / progress.total) * 100;
  return (
    <div className="progress">
      <div className="progress-track" aria-hidden="true">
        <i className="progress-done" style={{ width: `${done}%` }} />
        <i className="progress-wait" style={{ width: `${waiting}%` }} />
      </div>
      <span>
        {progress.done === progress.total ? 'All data in' : `${progress.done} of ${progress.total} done`}
        {progress.waiting ? ` · ${progress.waiting} to check` : ''}
      </span>
    </div>
  );
};

export const Disclosure = ({ title, sub, children, startOpen = false }) => {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className={`card fold${open ? ' fold-open' : ''}`}>
      <button type="button" className="fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          <strong>{title}</strong>
          {sub ? <span className="muted">{sub}</span> : null}
        </span>
        <Icon name="down" />
      </button>
      {open ? <div className="fold-body">{children}</div> : null}
    </section>
  );
};

export const CopyButton = ({ text, label = 'Copy' }) => {
  const [state, setState] = useState(null);
  return (
    <Button
      small
      icon={state === 'done' ? 'check' : 'copy'}
      onClick={async () => {
        setState((await copyText(text)) ? 'done' : 'failed');
      }}
    >
      {state === 'done' ? 'Copied' : state === 'failed' ? 'Select and copy it' : label}
    </Button>
  );
};

export const Empty = ({ title, text, children }) => (
  <div className="empty">
    <h3>{title}</h3>
    <p className="muted">{text}</p>
    {children ? <div className="actions center">{children}</div> : null}
  </div>
);

export const Loading = ({ label }) => (
  <div className="loading" role="status">
    <span className="spin" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export const PageHead = ({ title, sub, children }) => (
  <div className="page-head">
    <div>
      <h2>{title}</h2>
      {sub ? <p className="muted">{sub}</p> : null}
    </div>
    {children ? <div className="actions">{children}</div> : null}
  </div>
);
