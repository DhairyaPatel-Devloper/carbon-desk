// One buyer request: the number, what is still missing, the data tasks, the actions and the proof trail.

import React, { useEffect, useState } from 'react';
import { BarChart, Button, Checkbox, DynamicTable, Heading, HelperMessage, LineChart, Link, LoadingButton, Lozenge, SectionMessage, Select, Spinner, Stack, Text, TextArea, Textfield } from '@forge/react';
import { call } from './api.js';
import { dateText, dueText, eur, num, option, pct, unitName } from './format.js';
import { Card, Counts, Field, Problem, Progress, Row, Stat, TaskStatus, Warnings } from './ui.jsx';

const VOLUME_UNITS = ['L', 'm3'];
const blankFuel = () => ({ fuel: '', quantity: '', unit: 't', kgPerUnit: '' });

const FuelTask = ({ boot, task, canEdit, onSave, busy, error }) => {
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
    return saved ? <Text>{saved.fuels.length ? `${saved.fuels.length} fuel line(s), ${num(saved.tCO2, 3)} t CO2 with the official factors.` : 'No fuel is burned in this factory.'}</Text> : <Text color="color.text.subtle">Not entered yet.</Text>;
  }
  return (
    <Stack space="space.100">
      <Text color="color.text.subtle">Fuel burned in furnaces, ovens and boilers to make this product in the year, from the purchase bills. Leave out diesel for generators and vehicles. If the same fuel also makes other products, enter the total here and, under Production, the tonnes of all those products together. Electricity is not counted for these goods.</Text>
      {lines.map((line, i) => (
        <Row key={i}>
          <Field id={`fuel${i}`} label="Fuel">
            <Select inputId={`fuel${i}`} options={fuels} value={option(fuels, line.fuel)} onChange={(o) => setLine(i, 'fuel')(o ? o.value : '')} placeholder="Choose a fuel" />
          </Field>
          <Field id={`qty${i}`} label="Quantity">
            <Textfield id={`qty${i}`} value={line.quantity} onChange={(e) => setLine(i, 'quantity')(e.target.value)} placeholder="0" />
          </Field>
          <Field id={`unit${i}`} label="Unit" help={line.unit === 'GJ' || line.unit === 'MWh' ? 'Energy on a net calorific value basis. If your gas bill says gross (GCV), multiply by 0.9 first.' : null}>
            <Select inputId={`unit${i}`} options={units} value={option(units, line.unit)} onChange={(o) => setLine(i, 'unit')(o ? o.value : 't')} />
          </Field>
          {VOLUME_UNITS.includes(line.unit) ? (
            <Field id={`kg${i}`} label={`Kilograms per ${line.unit === 'L' ? 'litre' : 'cubic metre'}`} help="From the fuel supplier's bill or data sheet.">
              <Textfield id={`kg${i}`} value={line.kgPerUnit} onChange={(e) => setLine(i, 'kgPerUnit')(e.target.value)} />
            </Field>
          ) : null}
          <Stack space="space.050">
            <Text size="small" color="color.text.subtle">Line</Text>
            <Button appearance="subtle" onClick={() => setLines((all) => all.filter((_, j) => j !== i))}>Remove</Button>
          </Stack>
        </Row>
      ))}
      <Row>
        <Button onClick={() => { setNoFuel(false); setLines((all) => [...all, blankFuel()]); }}>Add a fuel</Button>
      </Row>
      {lines.length === 0 ? <Checkbox label="No fuel is burned in this factory" isChecked={noFuel} onChange={(e) => setNoFuel(e.target.checked)} /> : null}
      <Checkbox label="An accredited verifier has checked these figures (I have the verification report)" isChecked={verified} onChange={(e) => setVerified(e.target.checked)} />
      {verified ? (
        <Row>
          <Field id="verifierName" label="Name of the accredited verifier" error={error?.field === 'verifierName' ? error.message : null}>
            <Textfield id="verifierName" value={verifierName} onChange={(e) => setVerifierName(e.target.value)} />
          </Field>
          <Field id="reportRef" label="Verification report (number or date)" help="Attach the report to the Jira task. Carbon Desk records who said it was verified; it does not check the report." error={error?.field === 'reportRef' ? error.message : null}>
            <Textfield id="reportRef" value={reportRef} onChange={(e) => setReportRef(e.target.value)} />
          </Field>
        </Row>
      ) : (
        <HelperMessage>Until a verifier has checked your own figures, your buyer pays on the EU default value. The number below is then an estimate of what verification is worth.</HelperMessage>
      )}
      {saved ? <HelperMessage>{`Saved: ${num(saved.tCO2, 3)} t CO2 with the official emission factors${saved.savedBy ? `, entered by ${saved.savedBy}` : ''}.`}</HelperMessage> : null}
      <Problem error={error} />
      <Row>
        <LoadingButton appearance="primary" isLoading={busy} onClick={() => onSave({ fuels: lines, noFuel, verified, verifierName, reportRef })}>{saved ? 'Save changes' : 'Save fuel'}</LoadingButton>
      </Row>
    </Stack>
  );
};

const ProductionTask = ({ task, request, canEdit, onSave, busy, error }) => {
  const [outputT, setOutputT] = useState(task.data ? String(task.data.outputT) : '');
  if (!canEdit) return task.data ? <Text>{`${num(task.data.outputT, 3)} t produced.`}</Text> : <Text color="color.text.subtle">Not entered yet.</Text>;
  return (
    <Stack space="space.100">
      <Row>
        <Field id="outputT" label={`Tonnes of ${request.product.name} made in ${request.year}`} help="Must cover the same period as the fuel figures. If the fuel entered also made other products, enter the tonnes of all of them together.">
          <Textfield id="outputT" value={outputT} onChange={(e) => setOutputT(e.target.value)} placeholder="0" />
        </Field>
      </Row>
      <Problem error={error} />
      <Row>
        <LoadingButton appearance="primary" isLoading={busy} onClick={() => onSave({ outputT })}>{task.data ? 'Save changes' : 'Save production'}</LoadingButton>
      </Row>
    </Stack>
  );
};

const SupplierTask = ({ boot, task, request, canEdit, link, onLink, onReview, onReopen, busy, error }) => {
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState('');
  const d = task.data;
  const proofs = (task.proofs || []).filter((x) => !x.stale);
  const registered = request.product.inputs.find((x) => x.id === task.inputId)?.country;
  const message = link
    ? `Hello, ${boot.settings.companyName} needs the carbon figure for the ${task.inputName} you supply. Our buyer in Europe has to report it under the EU carbon border rule (CBAM). Please open this private link and answer by ${dateText(request.dueDate)}. It takes about 3 minutes and works on a phone. The form is also in Hindi and Gujarati.\n${link.url}`
    : '';
  return (
    <Stack space="space.100">
      <Row>
        <Counts kind={task.counts} />
        {proofs.length ? <Lozenge appearance="new">{`${proofs.length} proof file${proofs.length === 1 ? '' : 's'} on the work item`}</Lozenge> : null}
      </Row>
      {d && d.answer === 'number' ? (
        <Stack space="space.050">
          <Text>{`${task.supplierName} reported ${num(d.see, 4)} t CO2e per tonne for ${d.period}, from ${d.installation}, ${d.country}${d.route ? ` (route ${d.route})` : ''}.`}</Text>
          <Text>{d.verified ? `They say an accredited verifier checked it${d.verifierName ? ` (${d.verifierName})` : ''}.` : 'They say it has not been verified.'}{` Filled in by ${d.contactName} (${d.contact}).`}</Text>
          {d.lowForRoute ? <Text color="color.text.danger">{d.lowForRoute}</Text> : null}
          {d.period !== request.year ? <Text color="color.text.danger">{`The figure covers ${d.period}, but this request is for ${request.year}. Check that the metal was made in ${d.period}.`}</Text> : null}
          {d.note ? <Text color="color.text.subtle">{`Their note: ${d.note}`}</Text> : null}
          {registered && d.country !== registered ? <Text color="color.text.danger">{`They say the plant is in ${d.country}, but this supplier is registered in ${registered}. Check which is right before you accept.`}</Text> : null}
          {d.verified && task.status === 'submitted' ? <Text color="color.text.subtle">Open the Jira task and read the report before you accept. The figure counts as verified only after you accept it.</Text> : null}
        </Stack>
      ) : null}
      {d && d.answer === 'no_number' ? (
        <Text>{`${task.supplierName} does not have this number.${d.millName ? ` The metal was made by ${d.millName}${d.millContact ? ` (${d.millContact})` : ''}. You can send the same link to the mill.` : ''} Filled in by ${d.contactName} (${d.contact}).`}</Text>
      ) : null}
      {!d && task.returned ? <Text color="color.text.subtle">{`Returned to the supplier: ${task.returned.reason}`}</Text> : null}
      {!d && !task.returned ? <Text color="color.text.subtle">No answer yet. Send the supplier their private link.</Text> : null}

      {canEdit && task.status === 'submitted' ? (
        returning ? (
          <Stack space="space.100">
            <Field id={`reason${task.id}`} label="What should the supplier correct?">
              <Textfield id={`reason${task.id}`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: the figure looks like kilograms, not tonnes" />
            </Field>
            <Row>
              <LoadingButton appearance="warning" isLoading={busy} onClick={() => onReview({ decision: 'return', reason })}>Return to supplier</LoadingButton>
              <Button onClick={() => setReturning(false)}>Cancel</Button>
            </Row>
          </Stack>
        ) : (
          <Row>
            <LoadingButton appearance="primary" isLoading={busy} onClick={() => onReview({ decision: 'accept' })}>{d?.answer === 'number' ? 'Accept this figure' : 'Close: no figure'}</LoadingButton>
            <Button onClick={() => setReturning(true)}>Return for correction</Button>
          </Row>
        )
      ) : null}
      {canEdit && task.status === 'accepted' && task.counts !== 'verified' ? (
        <Row>
          <LoadingButton isLoading={busy} onClick={onReopen}>Open again for a verified figure</LoadingButton>
          <Text size="small" color="color.text.subtle">When the supplier has a verifier's report, open the task again and send them a new link.</Text>
        </Row>
      ) : null}
      <Problem error={error} />

      {canEdit && task.status !== 'accepted' ? (
        link ? (
          <Stack space="space.100">
            <Field id={`link${task.id}`} label="Private link for this supplier" help={`Works until ${dateText(link.expires)}. Anyone with the link can answer for this supplier, so send it only to them. Making a new link turns this one off.`}>
              <Textfield id={`link${task.id}`} value={link.url} isReadOnly />
            </Field>
            <Field id={`msg${task.id}`} label="Message you can copy into WhatsApp or email">
              <TextArea id={`msg${task.id}`} value={message} isReadOnly minimumRows={4} />
            </Field>
            <Row>
              <Link href={link.url} openNewTab>Open the supplier form</Link>
            </Row>
          </Stack>
        ) : (
          <Row>
            <LoadingButton isLoading={busy} onClick={onLink}>{task.hasLink ? 'Make a new private link' : 'Make a private link'}</LoadingButton>
            <Text size="small" color="color.text.subtle">The link is shown once and not stored. A new link turns the old one off.</Text>
          </Row>
        )
      ) : null}
    </Stack>
  );
};

const Breakdown = ({ result }) => {
  const r = result.declarable;
  const rows = [
    {
      key: 'process',
      cells: [
        { key: 'what', content: <Text weight="medium">Your own factory</Text> },
        { key: 'qty', content: <Text>{`${num(r.process.directEmissionsT, 2)} t CO2 / ${num(r.process.outputT, 2)} t`}</Text> },
        { key: 'see', content: <Text>{num(r.process.see, 4)}</Text> },
        { key: 'basis', content: <Text>{r.process.verified ? 'verified' : 'your figures, not yet verified'}</Text> },
        { key: 'adds', content: <Text>{num(r.process.see, 4)}</Text> },
        { key: 'free', content: <Text>{num(r.process.sefa, 4)}</Text> },
      ],
    },
    ...r.inputs.map((x, i) => ({
      key: `in${i}`,
      cells: [
        { key: 'what', content: <Text weight="medium">{x.name}</Text> },
        { key: 'qty', content: <Text>{`${num(x.tonnesPerTonne, 3)} t per t`}</Text> },
        { key: 'see', content: <Text>{num(x.see, 4)}</Text> },
        { key: 'basis', content: <Text>{`${x.basis}${x.sefaBasis ? `. Free allocation: ${x.sefaBasis}` : ''}`}</Text> },
        { key: 'adds', content: <Text>{num(x.seeContribution, 4)}</Text> },
        { key: 'free', content: <Text>{num(x.sefaContribution, 4)}</Text> },
      ],
    })),
    {
      key: 'total',
      cells: [
        { key: 'what', content: <Text weight="bold">Total per tonne of product</Text> },
        { key: 'qty', content: <Text> </Text> },
        { key: 'see', content: <Text> </Text> },
        { key: 'basis', content: <Text>{`certificates = ${num(r.see, 4)} - ${num(r.sefa, 4)} = ${num(r.certificatesPerTonne, 4)}`}</Text> },
        { key: 'adds', content: <Text weight="bold">{num(r.see, 4)}</Text> },
        { key: 'free', content: <Text weight="bold">{num(r.sefa, 4)}</Text> },
      ],
    },
  ];
  return (
    <Stack space="space.100">
      <Heading size="xsmall">How the number is made</Heading>
      <DynamicTable
        label="Calculation"
        head={{
          cells: [
            { key: 'what', content: 'Part' },
            { key: 'qty', content: 'Quantity' },
            { key: 'see', content: 't CO2e per tonne' },
            { key: 'basis', content: 'Basis' },
            { key: 'adds', content: 'Adds to emissions' },
            { key: 'free', content: 'Free allocation' },
          ],
        }}
        rows={rows}
      />
      <Text size="small" color="color.text.subtle">
        {`Cost per tonne = ${num(r.certificatesPerTonne, 4)} certificates x ${eur(r.priceEur, 2)} (${r.priceBasis}) = ${eur(r.costPerTonneEur, 2)}. With no data: ${num(result.default.defaultValue.value, 3)} x ${num(1 + result.default.markup, 2)} mark-up = ${num(result.default.see, 4)}, less free allocation ${num(result.default.sefa, 4)} = ${num(result.default.certificatesPerTonne, 4)} certificates. The method and sources are on the Method tab.`}
      </Text>
    </Stack>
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
  const canEdit = boot.access.edit;

  useEffect(() => {
    if (initial) return;
    call('getRequest', { id }).then((r) => (r.ok ? setView(r.value) : setError(r.error)));
  }, [id]);

  if (error && !view) {
    return (
      <Stack space="space.200">
        <Row><Button onClick={onBack}>Back to requests</Button></Row>
        <Problem error={error} />
      </Stack>
    );
  }
  if (!view) return <Spinner label="Loading the request" />;

  const { request, tasks, result, progress } = view;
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
  const saveOwn = (task) => async (data) => refresh(await run(task.id, 'saveOwnData', { requestId: request.id, taskId: task.id, data }, task.id));
  const review = (task) => async (decision) => {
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
  const reopen = (task) => async () => refresh(await run(task.id, 'reopenSupplierTask', { requestId: request.id, taskId: task.id }, task.id));
  const retryIssue = (task) => async () => refresh(await run(task.id, 'retryTaskIssue', { requestId: request.id, taskId: task.id }, task.id));
  const reloadRequest = async () => {
    setBusy('refresh');
    const r = await call('getRequest', { id: request.id });
    setBusy(null);
    if (r.ok) setView(r.value);
    else setError(r.error);
  };
  const makeLink = (task) => async () => {
    const link = await run(task.id, 'newSupplierLink', { requestId: request.id, taskId: task.id }, task.id);
    if (link) setLinks((all) => ({ ...all, [task.id]: link }));
  };
  const createAction = async (action) => {
    const record = await run(action.id, 'createActionTask', { requestId: request.id, actionId: action.id });
    if (record) setView((v) => ({ ...v, request: { ...v.request, actionTasks: [...(v.request.actionTasks || []).filter((x) => x.actionId !== record.actionId), record] } }));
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

  const ready = result.ready;
  const scenario = ready
    ? [
        { scenario: 'No data (EU default)', eur: result.default.costPerTonneEur },
        { scenario: result.countsToday ? 'Declarable today (verified)' : 'With your data (estimate)', eur: result.declarable.costPerTonneEur },
        ...(result.potential ? [{ scenario: 'If supplier figures are verified', eur: result.potential.costPerTonneEur }] : []),
      ]
    : [];
  const path = ready && result.trajectory
    ? result.trajectory.rows.flatMap((row) => [
        { year: String(row.year), eur: row.defaultCostPerTonneEur, line: 'No data (EU default)' },
        { year: String(row.year), eur: row.declarableCostPerTonneEur, line: result.countsToday ? 'With your data (verified)' : 'With your data (estimate)' },
      ])
    : [];

  return (
    <Stack space="space.300">
      <Row>
        <Button onClick={onBack}>Back to requests</Button>
        <LoadingButton isLoading={busy === 'refresh'} onClick={reloadRequest}>Refresh</LoadingButton>
      </Row>
      <Stack space="space.100">
        <Heading size="medium">{`${request.buyerName}: ${num(request.quantityT, 3)} t ${request.product.name} (${request.year})`}</Heading>
        <Row>
          <Link href={`/browse/${request.issueKey}`} openNewTab>{`Jira work item ${request.issueKey}`}</Link>
          <Text>{`Due ${dateText(request.dueDate)} (${dueText(request.dueDate)})`}</Text>
          <Progress progress={progress} />
          {request.buyerRef ? <Text color="color.text.subtle">{`Buyer reference ${request.buyerRef}`}</Text> : null}
        </Row>
      </Stack>
      <Problem error={error} />
      <Warnings items={warnings} title="Done, with a note" />

      {result.error ? <Problem error={result.error} title="The number could not be calculated" /> : null}
      {result.default ? (
        <Row>
          <Stat label="With no data (EU default)" value={eur(result.default.costEur)} hint={`${eur(result.default.costPerTonneEur, 2)} per tonne`} />
          {ready ? <Stat label={result.countsToday ? 'Declarable today (verified)' : 'With your data (estimate)'} value={eur(result.declarable.costEur)} hint={`${eur(result.declarable.costPerTonneEur, 2)} per tonne`} /> : null}
          {ready ? <Stat label={result.countsToday ? 'Saved for the buyer' : 'Below the EU default'} value={eur(result.savingNow.totalEur)} hint={result.countsToday ? `${pct(result.savingNow.percent)} of the EU default` : `${pct(result.savingNow.percent)}; counts once your own data is verified`} /> : null}
          {ready && result.potential ? <Stat label="If supplier figures are verified" value={eur(result.potential.costEur)} hint={`${eur(result.savingPotential.totalEur)} below the EU default (${pct(result.savingPotential.percent)})`} /> : null}
        </Row>
      ) : null}
      {result.defaultOnly ? (
        <SectionMessage appearance="information" title="EU default value only">
          <Text>For this kind of good the EU also counts electricity, which this version does not calculate. The figure above is what the buyer pays with the EU default value.</Text>
        </SectionMessage>
      ) : null}
      {!ready && result.missing && result.missing.length ? (
        <SectionMessage appearance="information" title="Still needed before your own number can be calculated">
          <Stack space="space.050">
            {result.missing.map((m) => <Text key={m.kind}>{m.what}</Text>)}
          </Stack>
        </SectionMessage>
      ) : null}
      {ready && !result.countsToday ? (
        <SectionMessage appearance="warning" title="An estimate until your own data is verified">
          <Text>The EU accepts actual values only after an accredited verifier has checked them. Your own fuel and production figures are not marked as verified, so your buyer still pays on the default value today. This number shows what verification is worth; the evidence collected here is what the verifier will ask for.</Text>
        </SectionMessage>
      ) : null}
      {ready && result.countsToday ? (
        <SectionMessage appearance="success" title="Declarable today">
          <Text>Your own figures are marked as verified. Supplier figures count where a report was accepted; for the others the EU default value is used, which the rules allow. Carbon Desk has not checked the verification reports themselves.</Text>
        </SectionMessage>
      ) : null}
      <Warnings items={(result.warnings || []).filter((w) => !/^Estimate:/.test(w))} title="About this number" />

      {ready ? (
        <Row>
          <BarChart data={scenario} xAccessor="scenario" yAccessor="eur" title="Carbon cost per tonne of product (EUR)" height={280} width={460} />
          {path.length ? <LineChart data={path} xAccessor="year" yAccessor="eur" colorAccessor="line" title="Cost per tonne as free allocation is phased out (EUR)" subtitle="Price, default values and benchmarks held at today's values; 2031 to 2034 use preliminary factors" height={280} width={520} /> : null}
        </Row>
      ) : null}
      {ready && result.trajectory ? <Text size="small" color="color.text.subtle">{`${result.trajectory.assumption} The default values will be revised by the Commission, so later years are a guide, not a forecast.`}</Text> : null}

      {tasks.length ? <Heading size="small">Data tasks</Heading> : null}
      {tasks.map((task) => (
        <Card key={task.id}>
          <Stack space="space.150">
            <Row>
              <Text weight="bold">{task.title}</Text>
              <TaskStatus status={task.status} />
              {task.issueKey ? <Link href={`/browse/${task.issueKey}`} openNewTab>{task.issueKey}</Link> : <Lozenge appearance="removed">Jira task missing</Lozenge>}
              {!task.issueKey && canEdit ? <LoadingButton spacing="compact" isLoading={busy === task.id} onClick={retryIssue(task)}>Create the Jira task</LoadingButton> : null}
            </Row>
            {task.kind === 'fuel' ? <FuelTask boot={boot} task={task} canEdit={canEdit} onSave={saveOwn(task)} busy={busy === task.id} error={taskError[task.id]} /> : null}
            {task.kind === 'production' ? <ProductionTask task={task} request={request} canEdit={canEdit} onSave={saveOwn(task)} busy={busy === task.id} error={taskError[task.id]} /> : null}
            {task.kind === 'supplier' ? <SupplierTask boot={boot} task={task} request={request} canEdit={canEdit} link={links[task.id]} onLink={makeLink(task)} onReview={review(task)} onReopen={reopen(task)} busy={busy === task.id} error={taskError[task.id]} /> : null}
          </Stack>
        </Card>
      ))}

      {ready && result.actions.length ? (
        <Stack space="space.150">
          <Heading size="small">What would cut the cost most</Heading>
          {result.actions.map((action) => {
            const made = (request.actionTasks || []).find((x) => x.actionId === action.id);
            return (
              <Card key={action.id}>
                <Stack space="space.100">
                  <Row>
                    <Text weight="bold">{action.title}</Text>
                    {action.status === 'calculated' ? (
                      <Lozenge appearance="success">{`Would save ${eur(action.savingPerTonneEur, 2)} per tonne${action.savingTotalEur !== null ? `, ${eur(action.savingTotalEur)} on this order` : ''}`}</Lozenge>
                    ) : (
                      <Lozenge appearance="moved">{`Up to ${eur(action.atStakePerTonneEur, 2)} per tonne at stake${action.atStakeTotalEur !== null ? `, ${eur(action.atStakeTotalEur)} on this order` : ''}`}</Lozenge>
                    )}
                  </Row>
                  <Text>{action.detail}</Text>
                  <Text size="small" color="color.text.subtle">{`Proof needed: ${action.evidence}`}</Text>
                  <Row>
                    {made ? (
                      <Link href={`/browse/${made.issueKey}`} openNewTab>{`Jira task ${made.issueKey}`}</Link>
                    ) : canEdit ? (
                      <LoadingButton isLoading={busy === action.id} onClick={() => createAction(action)}>Create a Jira task for this</LoadingButton>
                    ) : null}
                  </Row>
                </Stack>
              </Card>
            );
          })}
        </Stack>
      ) : null}

      {ready ? <Breakdown result={result} /> : null}

      {result.default ? (
        <Card>
          <Stack space="space.100">
            <Heading size="xsmall">Data sheet for the buyer</Heading>
            <Text color="color.text.subtle">A working paper as PDF (and a CSV copy) with the number, how it was made and the proof on file, using the field names of the European Commission's template. It is attached to the Jira work item, where you can download it and send it to the buyer. Its first lines say whether it is an estimate, and that it is not a verification report.</Text>
            {(request.reports || []).slice(-3).map((r) => (
              <Text key={r.at} size="small">{`${dateText(r.at)}: ${r.pdfName}${r.by ? `, by ${r.by}` : ''}`}</Text>
            ))}
            <Row>
              {canEdit ? <LoadingButton isLoading={busy === 'report'} onClick={report}>{(request.reports || []).length ? 'Attach an updated data sheet' : 'Attach the data sheet to the work item'}</LoadingButton> : null}
              {(request.reports || []).length ? <Link href={`/browse/${request.issueKey}`} openNewTab>{`Open ${request.issueKey} to download it`}</Link> : null}
            </Row>
          </Stack>
        </Card>
      ) : null}

      {boot.access.admin ? (
        <Row>
          {confirmRemove ? (
            <>
              <LoadingButton appearance="danger" isLoading={busy === 'remove'} onClick={remove}>Yes, remove it from Carbon Desk</LoadingButton>
              <Button onClick={() => setConfirmRemove(false)}>Keep it</Button>
              <Text size="small" color="color.text.subtle">The Jira work items stay as your record. Supplier links stop working.</Text>
            </>
          ) : (
            <Button appearance="subtle" onClick={() => setConfirmRemove(true)}>Remove this request</Button>
          )}
        </Row>
      ) : null}
    </Stack>
  );
};
