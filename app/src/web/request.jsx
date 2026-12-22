// One buyer request: the number first, then the data still needed, the ways to cut the cost,
// the data sheet for the buyer, and the calculation for whoever wants to check it.

import React, { useEffect, useState } from 'react';
import { call } from '../frontend/api.js';
import { dateText, eur, num, pct, unitName } from '../frontend/format.js';
import { MAIL_APPS, askAgent, mailUrl, openLink, saveFile } from './bridge.js';
import { CostChart, SourceChart, ViewSwitch, useView } from './charts.jsx';
import { Banner, Button, Card, Check, Chip, CopyButton, Disclosure, Field, Icon, Input, IssueLink, Loading, Problem, ProgressBar, Select, Warnings, clean } from './kit.jsx';
import { MoneyStep } from './home.jsx';
import { DueChip } from './requests.jsx';

const VOLUME_UNITS = ['L', 'm3'];
const blankFuel = () => ({ fuel: '', quantity: '', unit: 't', kgPerUnit: '' });

const FuelForm = ({ boot, task, canEdit, onSave, busy, error }) => {
  const saved = task.data;
  const [lines, setLines] = useState(saved?.fuels?.length ? saved.fuels.map((x) => ({ fuel: x.fuel, quantity: String(x.quantity), unit: x.unit, kgPerUnit: x.kgPerUnit ? String(x.kgPerUnit) : '' })) : saved ? [] : [blankFuel()]);
  const [noFuel, setNoFuel] = useState(Boolean(saved && !saved.fuels?.length));
  const [verified, setVerified] = useState(saved?.verified === true);
  const [verifierName, setVerifierName] = useState(saved?.verifierName || '');
  const [reportRef, setReportRef] = useState(saved?.reportRef || '');
  const fuels = boot.options.fuels.map((f) => ({ label: f.name, value: f.key }));
  const units = boot.options.units.map((u) => ({ label: unitName(u), value: u }));
  const setLine = (i, key) => (value) => setLines((all) => all.map((x, j) => (j === i ? { ...x, [key]: value } : x)));

  if (!canEdit) {
    return <p className={saved ? '' : 'muted'}>{saved ? (saved.fuels.length ? `${saved.fuels.length} fuel line(s), ${num(saved.tCO2, 3)} t CO2 with the official factors.` : 'No fuel is burned in this factory.') : 'Not entered yet.'}</p>;
  }
  return (
    <div className="stack-s">
      <p className="muted">Fuel burned in furnaces, ovens and boilers for this product in the year, from your purchase bills. Leave out diesel for generators and vehicles. If the same fuel also makes other products, enter the total and give the tonnes of all those products under “Tonnes you made”.</p>
      {lines.map((line, i) => (
        <div className="line" key={i}>
          <div className="form">
            <Field id={`fuel${i}`} label="Fuel">
              <Select id={`fuel${i}`} options={fuels} value={line.fuel} onChange={setLine(i, 'fuel')} placeholder="Choose a fuel" />
            </Field>
            <Field id={`qty${i}`} label="Quantity">
              <Input id={`qty${i}`} value={line.quantity} onChange={setLine(i, 'quantity')} placeholder="0" inputMode="decimal" />
            </Field>
            <Field id={`unit${i}`} label="Unit" hint={line.unit === 'GJ' || line.unit === 'MWh' ? 'Net calorific value. If your gas bill shows gross (GCV), multiply by 0.9 first.' : null}>
              <Select id={`unit${i}`} options={units} value={line.unit} onChange={setLine(i, 'unit')} />
            </Field>
            {VOLUME_UNITS.includes(line.unit) ? (
              <Field id={`kg${i}`} label={`Kilograms per ${line.unit === 'L' ? 'litre' : 'cubic metre'}`} hint="From the fuel supplier's bill or data sheet.">
                <Input id={`kg${i}`} value={line.kgPerUnit} onChange={setLine(i, 'kgPerUnit')} inputMode="decimal" />
              </Field>
            ) : null}
          </div>
          <Button small kind="subtle" onClick={() => setLines((all) => all.filter((_, j) => j !== i))}>
            Remove this fuel
          </Button>
        </div>
      ))}
      <div className="actions">
        <Button
          small
          icon="plus"
          onClick={() => {
            setNoFuel(false);
            setLines((all) => [...all, blankFuel()]);
          }}
        >
          Add a fuel
        </Button>
      </div>
      {lines.length === 0 ? (
        <Check checked={noFuel} onChange={setNoFuel}>
          No fuel is burned in this factory
        </Check>
      ) : null}
      <Check checked={verified} onChange={setVerified}>
        An accredited verifier has checked these figures and the tonnes produced (I have the report)
      </Check>
      {verified ? (
        <div className="form">
          <Field id="verifierName" label="Name of the accredited verifier" error={error?.field === 'verifierName' ? error.message : null}>
            <Input id="verifierName" value={verifierName} onChange={setVerifierName} />
          </Field>
          <Field id="reportRef" label="Verification report (number or date)" hint="Attach the report to the Jira task. Carbon Desk records who said it was verified; it does not check the report." error={error?.field === 'reportRef' ? error.message : null}>
            <Input id="reportRef" value={reportRef} onChange={setReportRef} />
          </Field>
        </div>
      ) : (
        <p className="hint">Until a verifier has checked your own figures, your buyer pays on the EU default. The number is then an estimate of what verification is worth.</p>
      )}
      {saved ? <p className="hint">{`Saved: ${num(saved.tCO2, 3)} t CO2 with the official emission factors${saved.savedBy ? `, entered by ${saved.savedBy}` : ''}.`}</p> : null}
      <Problem error={error} />
      <div className="actions">
        <Button kind="primary" busy={busy} onClick={() => onSave({ fuels: lines, noFuel, verified, verifierName, reportRef })}>
          {saved ? 'Save changes' : 'Save fuel'}
        </Button>
      </div>
    </div>
  );
};

const ProductionForm = ({ task, request, canEdit, onSave, busy, error }) => {
  const [outputT, setOutputT] = useState(task.data ? String(task.data.outputT) : '');
  if (!canEdit) return <p className={task.data ? '' : 'muted'}>{task.data ? `${num(task.data.outputT, 3)} t produced.` : 'Not entered yet.'}</p>;
  return (
    <div className="stack-s">
      <div className="form">
        <Field id="outputT" label={`Tonnes of ${clean(request.product.name)} made in ${request.year}`} hint="Same period as the fuel. If that fuel also made other products, give the tonnes of all of them together.">
          <Input id="outputT" value={outputT} onChange={setOutputT} placeholder="0" inputMode="decimal" />
        </Field>
      </div>
      <Problem error={error} />
      <div className="actions">
        <Button kind="primary" busy={busy} onClick={() => onSave({ outputT })}>
          {task.data ? 'Save changes' : 'Save production'}
        </Button>
      </div>
    </div>
  );
};

const Facts = ({ rows }) => (
  <dl className="facts">
    {rows
      .filter(([, value]) => value)
      .map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
  </dl>
);

// What the app could read in the supplier's file. A help for the reviewer, never a decision.
export const FileCheck = ({ proofs, see }) => {
  const c = [...proofs].reverse().find((x) => x.check)?.check;
  if (!c) return null;
  if (c.kind === 'photo' || c.kind === 'scan') return <p className="filecheck">The file is a photo or a scan, so its text cannot be read here. Open it on the Jira task and compare the figure yourself.</p>;
  if (c.kind !== 'read') return <p className="filecheck">The text of this file could not be read. Open it on the Jira task and compare the figure yourself.</p>;
  if (!c.figure) return <Banner tone="warn">{`The figure ${num(see, 4)} was not found in the text of their PDF. Open the file and check it before you accept.`}</Banner>;
  return (
    <div className="filecheck">
      <strong>{`${num(see, 4)} is in their PDF, page ${c.page}`}</strong>
      <q>{c.line}</q>
      {c.verifier === false ? <span className="hint">The verifier's name was not found in the file.</span> : null}
    </div>
  );
};

const savedMailApp = () => {
  try {
    return window.localStorage.getItem('carbon-desk-mail') || 'gmail';
  } catch {
    return 'gmail';
  }
};

// Opens a finished email to the supplier. The private link is made first if there is none on screen.
const EmailSupplier = ({ boot, supplier, name, link, busy, onLink, write }) => {
  const [to, setTo] = useState(supplier?.email || '');
  const [via, setVia] = useState(savedMailApp);
  const [bad, setBad] = useState(null);
  const send = async () => {
    const address = to.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setBad('Enter the email address of the mill.');
    setBad(null);
    const use = link || (await onLink());
    if (!use) return null;
    if (supplier && address !== supplier.email) call('saveSupplier', { ...supplier, email: address });
    openLink(mailUrl(via, { to: address, ...write(use) }));
    return null;
  };
  const choose = (value) => {
    setVia(value);
    try {
      window.localStorage.setItem('carbon-desk-mail', value);
    } catch {
      // The choice is then asked again next time.
    }
  };
  return (
    <div className="stack-s">
      <div className="form">
        <Field id={`to${name}`} label={`Email of ${name}`} error={bad}>
          <Input id={`to${name}`} value={to} onChange={setTo} inputMode="email" placeholder="name@mill.com" />
        </Field>
        <Field id={`via${name}`} label="Open it in">
          <Select id={`via${name}`} options={MAIL_APPS} value={via} onChange={choose} />
        </Field>
      </div>
      <div className="actions">
        <Button kind="primary" busy={busy} onClick={send}>
          Email the form to the mill
        </Button>
        <span className="hint">{`The email opens ready to send, with their private link, from your own address${boot.settings.companyName ? ` at ${boot.settings.companyName}` : ''}.`}</span>
      </div>
    </div>
  );
};

const COUNTS = {
  verified: ['Accepted as verified by your team', 'green'],
  estimate: ['Estimate: EU default still applies', 'amber'],
  default: ['No figure: EU default applies', 'red'],
};

const SupplierBody = ({ boot, task, request, canEdit, link, onLink, onReview, onReopen, busy, error }) => {
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState('');
  const d = task.data;
  // A new answer, or none, starts with the two choices again, not with the last correction.
  useEffect(() => {
    setReturning(false);
    setReason('');
  }, [d?.submittedAt]);
  const proofs = (task.proofs || []).filter((x) => !x.stale);
  const registered = request.product.inputs.find((x) => x.id === task.inputId)?.country;
  const supplier = clean(task.supplierName);
  const record = boot.suppliers.find((s) => s.id === request.product.inputs.find((x) => x.id === task.inputId)?.supplierId);
  const textFor = (l) =>
    `Hello, ${boot.settings.companyName} needs the carbon figure for the ${task.inputName} you supply. Our buyer in Europe has to report it under the EU carbon border rule (CBAM). Please open this private link and answer by ${dateText(request.dueDate)}. It takes about 3 minutes and works on a phone.\n\n${l.url}`;
  const message = link ? textFor(link) : '';
  const [countsText, countsTone] = COUNTS[task.counts] || [];
  return (
    <div className="stack-s">
      <div className="chips">
        {countsText ? <Chip tone={countsTone}>{countsText}</Chip> : null}
        {proofs.length ? <Chip tone="blue">{`${proofs.length} proof file${proofs.length === 1 ? '' : 's'} on the work item`}</Chip> : null}
      </div>
      {d && d.answer === 'number' ? (
        <>
          <p className="said">{`${supplier} reported ${num(d.see, 4)} t CO2e per tonne.`}</p>
          <Facts
            rows={[
              ['Year', String(d.period)],
              ['Plant', `${clean(d.installation)}, ${d.country}${d.route ? ` (route ${d.route})` : ''}`],
              ['Verified', d.verified ? `They say an accredited verifier checked it${d.verifierName ? `: ${clean(d.verifierName)}` : ''}` : 'They say it has not been verified'],
              ['Filled in by', `${clean(d.contactName)} (${d.contact})`],
              ['Their note', d.note],
            ]}
          />
          <FileCheck proofs={proofs} see={d.see} />
          {d.lowForRoute ? <Banner tone="warn">{d.lowForRoute}</Banner> : null}
          {d.period !== request.year ? <Banner tone="warn">{`The figure covers ${d.period}, but this request is for ${request.year}. Check that the metal was made in ${d.period}.`}</Banner> : null}
          {registered && d.country !== registered ? <Banner tone="warn">{`They say the plant is in ${d.country}, but this supplier is registered in ${registered}. Check which is right before you accept.`}</Banner> : null}
          {d.verified && task.status === 'submitted' ? <p className="hint">Open the Jira task and read the report before you accept. The figure counts as verified only after you accept it.</p> : null}
        </>
      ) : null}
      {d && d.answer === 'no_number' ? <p>{`${supplier} does not have this number.${d.millName ? ` The metal was made by ${d.millName}${d.millContact ? ` (${d.millContact})` : ''}. You can send the same link to the mill.` : ''} Filled in by ${clean(d.contactName)} (${d.contact}).`}</p> : null}
      {!d && task.returned ? <Banner tone="info">{`Returned to the supplier: ${task.returned.reason}`}</Banner> : null}
      {!d && !task.returned ? <p className="muted">No answer yet. Send the supplier their private link.</p> : null}

      {canEdit && task.status === 'submitted' ? (
        returning ? (
          <div className="stack-s">
            <Field id={`reason${task.id}`} label="What should the supplier correct?">
              <Input id={`reason${task.id}`} value={reason} onChange={setReason} placeholder="For example: the figure looks like kilograms, not tonnes" />
            </Field>
            <div className="actions">
              <Button kind="primary" busy={busy} onClick={() => onReview({ decision: 'return', reason })}>
                Return to supplier
              </Button>
              <Button onClick={() => setReturning(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <Button kind="primary" icon="check" busy={busy} onClick={() => onReview({ decision: 'accept' })}>
              {d?.answer === 'number' ? 'Accept this figure' : 'Close: no figure'}
            </Button>
            <Button onClick={() => setReturning(true)}>Return for correction</Button>
          </div>
        )
      ) : null}
      {canEdit && task.status === 'accepted' && task.counts !== 'verified' ? (
        <div className="stack-s">
          <p className="hint">When the supplier has a verifier's report, open the task again and send them a new link.</p>
          <div className="actions">
            <Button small busy={busy} onClick={onReopen}>
              Open again for a verified figure
            </Button>
          </div>
        </div>
      ) : null}
      <Problem error={error} />

      {canEdit && task.status === 'open' ? <EmailSupplier boot={boot} supplier={record} name={supplier} link={link} busy={busy} onLink={onLink} write={(l) => ({ subject: `Carbon figure for ${task.inputName}: ${boot.settings.companyName}`, body: textFor(l) })} /> : null}
      {canEdit && task.status !== 'accepted' ? (
        link ? (
          <div className="linkbox">
            <strong>Private link for this supplier</strong>
            <p className="hint">{`Works until ${dateText(link.expires)}. Anyone with the link can answer for this supplier, so send it only to them. A new link turns this one off.`}</p>
            <div className="copyline">
              <input type="text" readOnly value={link.url} aria-label="Private link" onFocus={(e) => e.target.select()} />
              <CopyButton text={link.url} label="Copy link" />
            </div>
            <Field id={`msg${task.id}`} label="Message you can send by WhatsApp or email">
              <textarea id={`msg${task.id}`} readOnly rows={8} value={message} />
            </Field>
            <div className="actions">
              <CopyButton text={message} label="Copy message" />
              <Button icon="out" onClick={() => openLink(link.url)}>
                Open the supplier form
              </Button>
            </div>
          </div>
        ) : (
          <div className="stack-s relink">
            <p className="hint">{task.status === 'submitted' ? 'Need a different answer from them? A new link turns the old one off.' : 'The link is shown once and not stored. A new link turns the old one off.'}</p>
            <div className="actions">
              <Button busy={busy} onClick={onLink}>
                {task.hasLink ? 'Make a new private link' : 'Make a private link'}
              </Button>
            </div>
          </div>
        )
      ) : null}
    </div>
  );
};

const TASK_STATE = {
  open: { chip: ['To do', 'neutral'], icon: 'dot', tone: 'grey' },
  submitted: { chip: ['Waiting for your check', 'amber'], icon: 'alert', tone: 'amber' },
  accepted: { chip: ['Done', 'green'], icon: 'check', tone: 'green' },
};

export const taskName = (task, request) => {
  if (task.kind === 'fuel') return 'Fuel burned in your factory';
  if (task.kind === 'production') return `Tonnes of ${clean(request.product.name)} you made`;
  return `${task.inputName} from ${clean(task.supplierName)}`;
};

export const taskSummary = (task) => {
  const d = task.data;
  if (task.kind === 'fuel') return d ? `${num(d.tCO2, 1)} t CO2 from ${d.fuels.length} fuel ${d.fuels.length === 1 ? 'line' : 'lines'}` : 'Not entered yet';
  if (task.kind === 'production') return d ? `${num(d.outputT, 3)} t made` : 'Not entered yet';
  if (d?.answer === 'number') return `Figure: ${num(d.see, 4)} t CO2e per tonne`;
  if (d?.answer === 'no_number') return 'They do not have the figure';
  return task.returned ? 'Returned for correction' : 'Waiting for their figure';
};

const TaskRow = ({ task, request, open, onToggle, busy, canEdit, onRetry, children }) => {
  const state = TASK_STATE[task.status] || TASK_STATE.open;
  const verb = !canEdit ? 'View' : task.status === 'submitted' ? 'Check answer' : task.status === 'accepted' ? 'View' : task.kind === 'supplier' ? 'Ask the supplier' : 'Enter';
  return (
    <li className={`task${open ? ' task-open' : ''}`}>
      <div className="task-head">
        <span className={`badge badge-${state.tone}`}>
          <Icon name={state.icon} size={20} />
        </span>
        <button type="button" className="task-title" aria-expanded={open} onClick={onToggle}>
          <strong>{taskName(task, request)}</strong>
          <span className="muted">{taskSummary(task)}</span>
        </button>
        <span className="task-side">
          <Chip tone={state.chip[1]}>{state.chip[0]}</Chip>
          <Button small kind={canEdit && !open && task.status === 'submitted' ? 'primary' : 'default'} onClick={onToggle}>
            {open ? 'Close' : verb}
          </Button>
        </span>
      </div>
      {open ? (
        <div className="task-body">
          <div className="task-jira">
            {task.issueKey ? <IssueLink issueKey={task.issueKey}>{`Jira task ${task.issueKey}`}</IssueLink> : <Chip tone="red">Jira task missing</Chip>}
            {!task.issueKey && canEdit ? (
              <Button small busy={busy} onClick={onRetry}>
                Create the Jira task
              </Button>
            ) : null}
          </div>
          {children}
        </div>
      ) : null}
    </li>
  );
};

const ActionCard = ({ action, made, canEdit, busy, onCreate }) => {
  const sure = action.status === 'calculated';
  const total = sure ? action.savingTotalEur : action.atStakeTotalEur;
  const per = sure ? action.savingPerTonneEur : action.atStakePerTonneEur;
  return (
    <article className="action">
      <div className={`action-money ${sure ? 'action-save' : 'action-stake'}`}>
        <span>{sure ? 'Would save' : 'Up to'}</span>
        <strong>{total !== null && total !== undefined ? eur(total) : eur(per, 2)}</strong>
        <span>{total !== null && total !== undefined ? (sure ? 'on this order' : 'at stake on this order') : sure ? 'per tonne' : 'at stake per tonne'}</span>
      </div>
      <div className="action-text">
        <h3>{clean(action.title)}</h3>
        <p>{clean(action.detail)}</p>
        <p className="hint">{`Proof needed: ${action.evidence} · ${eur(per, 2)} per tonne`}</p>
        <div className="actions">
          {made ? (
            <IssueLink issueKey={made.issueKey}>{`Jira task ${made.issueKey}`}</IssueLink>
          ) : canEdit ? (
            <Button small busy={busy} onClick={onCreate}>
              Create a Jira task for this
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
};

const Breakdown = ({ result }) => {
  const r = result.declarable;
  const rows = [
    { key: 'process', what: 'Your own factory', qty: `${num(r.process.directEmissionsT, 2)} t CO2 / ${num(r.process.outputT, 2)} t`, see: num(r.process.see, 4), basis: r.process.verified ? 'verified' : 'your figures, not yet verified', adds: num(r.process.see, 4), free: num(r.process.sefa, 4) },
    ...r.inputs.map((x, i) => ({ key: `in${i}`, what: clean(x.name), qty: `${num(x.tonnesPerTonne, 3)} t per t`, see: num(x.see, 4), basis: `${x.basis}${x.sefaBasis ? `. Free allocation: ${x.sefaBasis}` : ''}`, adds: num(x.seeContribution, 4), free: num(x.sefaContribution, 4) })),
  ];
  const heads = { what: 'Part', qty: 'Quantity', see: 't CO2e per tonne', adds: 'Adds to emissions', free: 'Free allocation', basis: 'Basis' };
  return (
    <>
      <div className="table-wrap">
        <table className="calc">
          <thead>
            <tr>
              {Object.entries(heads).map(([k, v]) => (
                <th key={k} scope="col">
                  {v}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                {Object.keys(heads).map((k) => (
                  <td key={k} data-label={heads[k]}>
                    {row[k]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="formula">{`Certificates per tonne = ${num(r.see, 4)} emissions − ${num(r.sefa, 4)} free allocation = ${num(r.certificatesPerTonne, 4)}`}</p>
      <p className="formula">{`Cost per tonne = ${num(r.certificatesPerTonne, 4)} × ${eur(r.priceEur, 2)} (${r.priceBasis}) = ${eur(r.costPerTonneEur, 2)}`}</p>
      <p className="hint">{`With no data: ${num(result.default.defaultValue.value, 3)} × ${num(1 + result.default.markup, 2)} mark-up = ${num(result.default.see, 4)}, less free allocation ${num(result.default.sefa, 4)} = ${num(result.default.certificatesPerTonne, 4)} certificates.`}</p>
    </>
  );
};

const Years = ({ trajectory, countsToday }) => {
  const max = Math.max(...trajectory.rows.map((r) => r.defaultCostPerTonneEur), 1);
  return (
    <>
      <div className="legend">
        <span className="key key-red">No data</span>
        <span className="key key-green">{countsToday ? 'With your data' : 'With your data (estimate)'}</span>
      </div>
      <div className="years">
        {trajectory.rows.map((row) => (
          <div className="year" key={row.year}>
            <div className="columns" aria-hidden="true">
              <i className="col-none" style={{ height: `${(row.defaultCostPerTonneEur / max) * 100}%` }} title={eur(row.defaultCostPerTonneEur)} />
              <i className="col-data" style={{ height: `${(row.declarableCostPerTonneEur / max) * 100}%` }} title={eur(row.declarableCostPerTonneEur)} />
            </div>
            <span className="year-name">{row.year}</span>
            <span className="year-value year-red">{num(row.defaultCostPerTonneEur, 0)}</span>
            <span className="year-value year-green">{num(row.declarableCostPerTonneEur, 0)}</span>
          </div>
        ))}
      </div>
      <p className="hint">{`EUR per tonne of product. ${trajectory.assumption} The Commission will revise the default values, so later years are a guide, not a forecast; 2031 to 2034 use preliminary factors.`}</p>
    </>
  );
};

export const RequestDetail = ({ boot, id, initial, firstLinks, firstWarnings, onBack, reload }) => {
  const [view, setView] = useState(initial || null);
  const [links, setLinks] = useState(() => Object.fromEntries([...((initial && initial.links) || []), ...(firstLinks || [])].map((l) => [l.taskId, l])));
  const [error, setError] = useState(null);
  const [taskError, setTaskError] = useState({});
  const [warnings, setWarnings] = useState(firstWarnings || []);
  const [busy, setBusy] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [openTask, setOpenTask] = useState(undefined);
  const [allActions, setAllActions] = useState(false);
  const [noRovo, setNoRovo] = useState(false);
  const [shape, setShape] = useView();
  const canEdit = boot.access.edit;

  useEffect(() => {
    if (initial) return;
    call('getRequest', { id }).then((r) => (r.ok ? setView(r.value) : setError(r.error)));
  }, [id]);

  const back = (
    <Button kind="subtle" icon="left" onClick={onBack}>
      Back to requests
    </Button>
  );
  if (error && !view) {
    return (
      <div className="stack">
        <div>{back}</div>
        <Problem error={error} />
      </div>
    );
  }
  if (!view) return <Loading label="Loading the request" />;

  const { request, tasks, result, progress } = view;
  // The task that needs a person first is open when the page is opened.
  const firstTodo = (tasks.find((t) => t.status === 'submitted') || null)?.id ?? null;
  const shown = openTask === undefined ? firstTodo : openTask;

  const run = async (key, name, payload, taskId) => {
    setBusy(key);
    setTaskError({});
    setError(null);
    const r = await call(name, payload);
    setBusy(null);
    if (!r.ok) {
      if (taskId) setTaskError({ [taskId]: r.error });
      else setError(r.error);
      return null;
    }
    setWarnings(r.warnings || []);
    return r.value;
  };
  const refresh = (value) => {
    if (value) {
      setView(value);
      reload();
    }
  };
  // Keeps the task that was being worked on open after the answer comes back.
  const keep = (taskId) => setOpenTask(taskId);
  const saveOwn = (task) => async (data) => {
    keep(task.id);
    refresh(await run(task.id, 'saveOwnData', { requestId: request.id, taskId: task.id, data }, task.id));
  };
  const review = (task) => async (decision) => {
    keep(task.id);
    setBusy(task.id);
    setTaskError({});
    const r = await call('reviewSupplierAnswer', { requestId: request.id, taskId: task.id, submittedAt: task.data?.submittedAt, ...decision });
    setBusy(null);
    if (r.ok) {
      setWarnings(r.warnings || []);
      return refresh(r.value);
    }
    // The supplier answered again while this page was open: show the new answer, do not accept blindly.
    if (r.error.code === 'answer_changed' && r.error.latest) setView(r.error.latest);
    return setTaskError({ [task.id]: r.error });
  };
  const reopen = (task) => async () => {
    keep(task.id);
    refresh(await run(task.id, 'reopenSupplierTask', { requestId: request.id, taskId: task.id }, task.id));
  };
  const retryIssue = (task) => async () => refresh(await run(task.id, 'retryTaskIssue', { requestId: request.id, taskId: task.id }, task.id));
  const reloadRequest = async () => {
    setBusy('refresh');
    const r = await call('getRequest', { id: request.id });
    setBusy(null);
    if (r.ok) {
      setView(r.value);
      reload();
    } else setError(r.error);
  };
  const makeLink = (task) => async () => {
    keep(task.id);
    const link = await run(task.id, 'newSupplierLink', { requestId: request.id, taskId: task.id }, task.id);
    if (link) setLinks((all) => ({ ...all, [task.id]: link }));
    return link;
  };
  const createAction = async (action) => {
    const record = await run(action.id, 'createActionTask', { requestId: request.id, actionId: action.id });
    if (record) setView((v) => ({ ...v, request: { ...v.request, actionTasks: [...(v.request.actionTasks || []).filter((x) => x.actionId !== record.actionId), record] } }));
  };
  const download = async () => {
    const file = await run('download', 'downloadReport', { requestId: request.id });
    if (file) saveFile(file.name, file.base64);
  };
  const report = async () => {
    const record = await run('report', 'attachReport', { requestId: request.id });
    if (record) setView((v) => ({ ...v, request: { ...v.request, reports: [...(v.request.reports || []), record] } }));
  };
  const remove = async () => {
    const r = await run('remove', 'removeRequest', { id: request.id });
    if (r) {
      reload();
      onBack();
    }
  };
  const explain = async () => {
    setNoRovo(!(await askAgent(`Explain the carbon number for ${request.issueKey} (${clean(request.buyerName)}). What is missing and what should I do next?`)));
  };

  const ready = result.ready;
  const def = result.default;
  const share = (value) => (def?.costEur ? value / def.costEur : 0);
  const actions = ready ? result.actions : [];
  const notes = (result.warnings || []).filter((w) => !/^Estimate:/.test(w));

  return (
    <div className="stack">
      <div className="bar">
        {back}
        <div className="actions">
          <Button small icon="refresh" busy={busy === 'refresh'} onClick={reloadRequest}>
            Refresh
          </Button>
          {result.default ? (
            <Button small kind="primary" busy={busy === 'download'} onClick={download}>
              Download report (PDF)
            </Button>
          ) : null}
        </div>
      </div>
      <div className="title">
        <h2>{clean(request.buyerName)}</h2>
        <p>{`${num(request.quantityT, 3)} t ${clean(request.product.name)} · made in ${request.year}`}</p>
        <div className="chips">
          {request.sample ? <Chip tone="purple">Sample</Chip> : null}
          <DueChip date={request.dueDate} done={progress.total > 0 && progress.done === progress.total} />
          <Chip>{`Due ${dateText(request.dueDate)}`}</Chip>
          {request.buyerRef ? <Chip>{`Buyer ref. ${request.buyerRef}`}</Chip> : null}
          <IssueLink issueKey={request.issueKey}>{`Jira work item ${request.issueKey}`}</IssueLink>
        </div>
      </div>
      <Problem error={error} />
      <Warnings items={warnings} title="Done, with a note" />
      {result.error ? <Problem error={result.error} title="The number could not be calculated" /> : null}

      {def ? (
        <Card title="What your buyer pays for the carbon" sub="EU carbon charge on this order" right={<ViewSwitch view={shape} onChange={setShape} />}>
          {shape === 'chart' ? (
            <div className="charts">
              <CostChart rows={[{ values: [def.costEur, ready ? result.declarable.costEur : null, ready && result.potential ? result.potential.costEur : null] }]} />
              {ready ? <SourceChart route={result.declarable} /> : null}
            </div>
          ) : (
          <div className="steps">
            <MoneyStep tone="red" label="With no data (EU default)" value={eur(def.costEur)} share={1} note={`${eur(def.costPerTonneEur, 2)} per tonne`} />
            {ready ? <MoneyStep tone="amber" label={result.countsToday ? 'Declarable today (verified)' : 'With your data (estimate)'} value={eur(result.declarable.costEur)} share={share(result.declarable.costEur)} note={`${eur(result.declarable.costPerTonneEur, 2)} per tonne`} /> : null}
            {ready && result.potential ? <MoneyStep tone="green" label="If supplier figures are verified" value={eur(result.potential.costEur)} share={share(result.potential.costEur)} note={`${eur(result.potential.costPerTonneEur, 2)} per tonne`} /> : null}
          </div>
          )}
          {ready ? (
            <p className="saving">
              <strong>{eur(result.savingNow.totalEur)}</strong>
              {result.countsToday ? ` saved for the buyer (${pct(result.savingNow.percent)} of the EU default)` : ` below the EU default (${pct(result.savingNow.percent)})`}
              {result.potential ? `; ${eur(result.savingPotential.totalEur)} (${pct(result.savingPotential.percent)}) if supplier figures are verified` : ''}
            </p>
          ) : null}
          {ready && !result.countsToday ? (
            <Banner tone="warn" title={`Today your buyer still pays ${eur(def.costEur)}`}>
              Your own fuel and production figures are not verified yet. The EU accepts real values only after an accredited verifier has checked them. The lower figure is an estimate of what verification is worth.
            </Banner>
          ) : null}
          {ready && result.countsToday ? (
            <Banner tone="ok" title="Declarable today">
              Your own figures are marked as verified. A supplier's figure counts where its report was accepted; for the others the EU default is used, which the rules allow. Carbon Desk has not checked the reports themselves.
            </Banner>
          ) : null}
          {result.defaultOnly ? (
            <Banner tone="info" title="EU default value only">
              This version calculates real numbers only for goods made from bought iron, steel or aluminium. The figure above is what the buyer pays with the EU default.
            </Banner>
          ) : null}
          {!ready && result.missing && result.missing.length ? (
            <Banner tone="info" title="Still needed before your own number can be calculated">
              {result.missing.map((m) => (
                <p key={m.kind}>{clean(m.what)}</p>
              ))}
            </Banner>
          ) : null}
          <div className="actions">
            <Button onClick={explain}>
              Ask AI to explain this
            </Button>
          </div>
          {noRovo ? <p className="hint">Rovo, Atlassian's AI, is not turned on for this site, so the agent cannot be opened.</p> : null}
        </Card>
      ) : null}

      {tasks.length ? (
        <Card title="Data tasks" sub="Each one is also a Jira task" right={<ProgressBar progress={progress} />}>
          <ul className="tasks">
            {tasks.map((task) => (
              <TaskRow key={task.id} task={task} request={request} open={shown === task.id} onToggle={() => setOpenTask(shown === task.id ? null : task.id)} busy={busy === task.id} canEdit={canEdit} onRetry={retryIssue(task)}>
                {task.kind === 'fuel' ? <FuelForm boot={boot} task={task} canEdit={canEdit} onSave={saveOwn(task)} busy={busy === task.id} error={taskError[task.id]} /> : null}
                {task.kind === 'production' ? <ProductionForm task={task} request={request} canEdit={canEdit} onSave={saveOwn(task)} busy={busy === task.id} error={taskError[task.id]} /> : null}
                {task.kind === 'supplier' ? <SupplierBody boot={boot} task={task} request={request} canEdit={canEdit} link={links[task.id]} onLink={makeLink(task)} onReview={review(task)} onReopen={reopen(task)} busy={busy === task.id} error={taskError[task.id]} /> : null}
              </TaskRow>
            ))}
          </ul>
        </Card>
      ) : null}

      {actions.length ? (
        <Card title="What would cut the cost most" sub="Biggest first. Turn any of them into a Jira task.">
          <div className="action-list">
            {(allActions ? actions : actions.slice(0, 3)).map((action) => (
              <ActionCard key={action.id} action={action} made={(request.actionTasks || []).find((x) => x.actionId === action.id)} canEdit={canEdit} busy={busy === action.id} onCreate={() => createAction(action)} />
            ))}
          </div>
          {actions.length > 3 ? (
            <div className="actions">
              <Button kind="subtle" onClick={() => setAllActions(!allActions)}>
                {allActions ? 'Show fewer' : `Show all ${actions.length}`}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}

      {def ? (
        <Card title="Data sheet for your buyer" sub="A PDF and CSV with the number, how it was made and the proof on file">
          <p className="muted">Press Download report at the top to get the PDF now, or attach it here so the team and the proof stay together in Jira. It says on its first line whether it is an estimate, and that it is not a verification report.</p>
          {(request.reports || []).slice(-3).map((r) => (
            <p key={r.at} className="file">
              <Icon name="doc" size={16} />
              <span>{`${dateText(r.at)}: ${r.pdfName}${r.by ? `, by ${r.by}` : ''}`}</span>
            </p>
          ))}
          <div className="actions">
            {canEdit ? (
              <Button icon="doc" busy={busy === 'report'} onClick={report}>
                {(request.reports || []).length ? 'Attach an updated data sheet' : 'Attach the data sheet to the work item'}
              </Button>
            ) : null}
            {(request.reports || []).length ? <IssueLink issueKey={request.issueKey}>{`Open ${request.issueKey} to download it`}</IssueLink> : null}
          </div>
        </Card>
      ) : null}

      {ready ? (
        <Disclosure title="How the number is made" sub="Every part of the sum">
          <Breakdown result={result} />
        </Disclosure>
      ) : null}
      {ready && result.trajectory ? (
        <Disclosure title="Cost in coming years" sub="The free allowance ends by 2034">
          <Years trajectory={result.trajectory} countsToday={result.countsToday} />
        </Disclosure>
      ) : null}
      {notes.length ? (
        <Disclosure title="Notes about this number" sub={`${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`} startOpen>
          {notes.map((w, i) => (
            <p key={i}>{clean(w)}</p>
          ))}
        </Disclosure>
      ) : null}

      {boot.access.admin ? (
        <div className="actions danger-zone">
          {confirmRemove ? (
            <>
              <Button kind="danger" busy={busy === 'remove'} onClick={remove}>
                Yes, remove it from Carbon Desk
              </Button>
              <Button onClick={() => setConfirmRemove(false)}>Keep it</Button>
              <span className="hint">The Jira work items stay as your record. Supplier links stop working.</span>
            </>
          ) : (
            <Button small kind="subtle" onClick={() => setConfirmRemove(true)}>
              Remove this request
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
};
