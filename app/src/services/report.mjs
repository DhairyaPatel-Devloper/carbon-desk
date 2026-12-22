// The data sheet an exporter sends to the EU buyer: the number, how it was made and the proof behind it.
// The summary uses the field names of the "Summary_4_goods" sheet in the European Commission's
// CBAM communication template for installation operators, so a declarant can copy it across.
// It is a working paper: it does not replace the operator's emissions report or a verifier's report.

import { FUEL_BY_KEY, ROUTE_LABELS } from '../engine/constants.mjs';
import { fail, ok, r6 } from '../engine/result.mjs';
import { b, doc, p } from '../jira/adf.mjs';
import { makePdf } from './pdf.mjs';
import { withLock } from './lock.mjs';
import { currentProofs, loadRequest } from './requests.mjs';
import { computeResult, inputKind } from './results.mjs';
import { getSettings } from './settings.mjs';

const n = (value, digits = 4) => (value === null || value === undefined ? 'n/a' : Number(value).toLocaleString('en-GB', { maximumFractionDigits: digits }));
const eur = (value, digits = 2) => (value === null || value === undefined ? 'n/a' : `EUR ${Number(value).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`);

// Share of the good's emissions that rests on EU default values rather than actual data.
export function defaultShare(route) {
  if (!route || !route.see) return 0;
  const fromDefaults = route.inputs.filter((x) => x.usedDefault).reduce((sum, x) => sum + x.seeContribution, 0);
  return r6(fromDefaults / route.see);
}

const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
export const MAX_REPORTS = 25;

const csvCell = (value) => {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet programs from running a typed formula
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function buildReport({ settings, request, tasks, result, now, preparedBy }) {
  const ready = result.ready;
  const route = ready ? result.declarable : null;
  const verified = ready && result.countsToday === true;
  const status = !ready
    ? 'EU DEFAULT VALUE - no actual data'
    : verified
      ? 'ACTUAL VALUES - stated as verified by the producer and its suppliers (records below). Carbon Desk has not checked the verification reports.'
      : 'ESTIMATE - NOT VERIFIED. The producer\'s own data is not verified, so the EU default value applies until it is.';
  // The standard PDF fonts cannot print other scripts. Say so instead of printing question marks.
  const plain = (text) =>
    String(text ?? '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      // Latin letters outside the font lose their accents (Ş -> S); the rest of Latin-1 stays.
      .replace(/[^\u0020-\u00FF\s]/g, (c) => ({ ı: 'i', İ: 'I', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', '€': 'EUR' })[c] || c.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''));
  const name = (text) => {
    const shown = plain(text);
    return /[^\u0020-\u00FF\s]/.test(shown) ? '(name in another script: see the Jira work item)' : shown;
  };
  const date = now.toISOString().slice(0, 10);
  const product = request.product;
  const fuelTask = tasks.find((x) => x.kind === 'fuel');

  const pdf = makePdf({ footer: `Carbon Desk data sheet ${request.issueKey}, prepared ${date}` });
  pdf.text('CBAM emissions data sheet', { font: 'bold', size: 18 }).space(2);
  pdf.text('Embedded emissions of a good exported to the EU, for the importer (CBAM declarant)', { gray: 0.35 });
  pdf.text('Working paper. Not the operator\'s emissions report and not a verification report.', { gray: 0.35 });
  pdf.notice(status);

  pdf.heading('1. Parties and goods');
  pdf.facts([
    ['Producer', `${name(settings.companyName)}, ${request.country || settings.country}`],
    ['Buyer (EU importer)', name(request.buyerName)],
    ['Buyer reference', request.buyerRef],
    ['Product name', name(product.name)],
    ['CN code', product.cn],
    ['CN name', product.description],
    ['Quantity', `${n(request.quantityT, 3)} t`],
    ['Year of production', request.year],
    ['Prepared', `${date}${preparedBy ? ` by ${preparedBy}` : ''}`],
    ['Jira work item', request.issueKey],
  ]);

  pdf.heading('2. Summary of the good');
  pdf.text('Field names follow the sheet "Summary_4_goods" of the European Commission\'s CBAM communication template for installation operators.', { size: 9, gray: 0.35 });
  const see = ready ? route.see : result.default.see;
  const sefa = ready ? route.sefa : result.default.sefa;
  const share = ready ? defaultShare(route) : 1;
  pdf.facts([
    ['Production process', product.sector],
    ['SEE (direct), t CO2e per t', n(see)],
    ['SEE (indirect), t CO2e per t', 'not applicable: only direct emissions are counted for this good'],
    ['SEE (total), t CO2e per t', n(see)],
    ['Unit', 't'],
    ['Share of emissions by default value', `${n(share * 100, 1)}%`],
    ['Specific free allocation SEFA, t CO2e per t', n(sefa)],
    ['Certificates per tonne (SEE - SEFA)', n(ready ? route.certificatesPerTonne : result.default.certificatesPerTonne)],
  ], { labelWidth: 235 });

  pdf.heading('3. What it costs the buyer');
  const price = result.default.priceEur;
  pdf.text(`Certificate price used: ${eur(price)} per t CO2e (${result.default.priceBasis}).`, { size: 9, gray: 0.35 });
  const costRows = [['No data: EU default value', n(result.default.see), n(result.default.sefa), n(result.default.certificatesPerTonne), eur(result.default.costPerTonneEur), eur(result.default.costEur, 0)]];
  if (ready) {
    costRows.push([verified ? 'With verified data' : 'With the data below (estimate)', n(route.see), n(route.sefa), n(route.certificatesPerTonne), eur(route.costPerTonneEur), eur(route.costEur, 0)]);
    if (result.potential) costRows.push(['If supplier figures are verified', n(result.potential.see), n(result.potential.sefa), n(result.potential.certificatesPerTonne), eur(result.potential.costPerTonneEur), eur(result.potential.costEur, 0)]);
  }
  pdf.table(['Case', 'SEE', 'SEFA', 'Cert./t', 'Cost per t', 'This order'], costRows, [32, 8, 8, 8, 12, 13]);
  if (ready) {
    pdf.space(4).text(`Difference to the EU default: ${eur(result.savingNow.perTonneEur)} per tonne, ${eur(result.savingNow.totalEur, 0)} on this order (${n(result.savingNow.percent, 0)}%).${verified ? '' : ' This is an estimate: the buyer pays on the default value until the producer\'s own data is verified.'}`);
  }

  if (ready) {
    pdf.heading('4. Own production process');
    const fuels = route.process.fuels || [];
    if (fuels.length) {
      pdf.table(
        ['Fuel', 'Quantity', 'NCV GJ/t', 'EF tCO2/TJ', 't CO2'],
        fuels.map((x) => [x.fuelName, `${n(x.quantity, 3)} ${x.unit}`, n(FUEL_BY_KEY[x.fuel]?.ncv, 1), n(x.emissionFactor, 1), n(x.tCO2, 3)]),
        [34, 16, 9, 10, 10]
      );
    } else {
      pdf.text('No fuel is burned in this factory.');
    }
    pdf.space(4).facts([
      ['Direct emissions in the year', `${n(route.process.directEmissionsT, 3)} t CO2`],
      ['Production in the year', `${n(route.process.outputT, 3)} t`],
      ['Own emissions per tonne', `${n(route.process.see)} t CO2e per t`],
      ['Benchmark for the own step (Column A)', `${n(route.process.benchmark.value)} ${route.process.benchmark.marker || ''}`],
      ['Status', route.process.verified ? `verified according to the producer${fuelTask?.data?.verifierName ? ` (verifier: ${name(fuelTask.data.verifierName)}, report: ${name(fuelTask.data.reportRef)})` : ''}` : 'not verified'],
    ], { labelWidth: 235 });

    pdf.heading('5. Precursors (bought metal)');
    pdf.table(
      ['Input', 'CN', 't per t', 'SEE', 'SEFA', 'Basis'],
      route.inputs.map((x) => [name(x.name), x.cn || '', n(x.tonnesPerTonne, 3), n(x.see), n(x.sefa), `${x.basis}${x.sefaBasis ? `; SEFA: ${x.sefaBasis}` : ''}`]),
      [26, 8, 7, 7, 7, 30]
    );
  }

  pdf.heading(ready ? '6. Proof on file' : '4. Proof on file');
  const proofRows = [];
  for (const task of tasks) {
    if (task.kind !== 'supplier') continue;
    const d = task.data;
    const counts = inputKind(task);
    // The app's own finding comes first and stands alone. What the supplier typed is kept apart,
    // so words typed into the form can never read as the app's verdict.
    const status = !d
      ? 'No answer. EU default applies.'
      : counts === 'verified'
        ? `Verified figure, accepted by ${task.reviewedBy || 'the producer'}.`
        : counts === 'estimate'
          ? `Estimate${task.status === 'accepted' ? ', accepted as an estimate' : ', not yet accepted'}. EU default applies.`
          : 'No figure. EU default applies.';
    const stated = !d ? '' : d.answer === 'number' ? `${n(d.see)} t CO2e/t for ${d.period}; plant: ${name(oneLine(d.installation))}, ${d.country}${d.route ? `; ${ROUTE_LABELS[d.route] || d.route}` : ''}; ${d.verified ? `says it is verified${d.verifierName ? ` by ${name(oneLine(d.verifierName))}` : ''}` : 'says it is not verified'}` : 'says they have no figure';
    proofRows.push([name(task.supplierName), task.issueKey || '', status, stated, currentProofs(task).map((x) => x.filename).join(', ') || 'none']);
  }
  if (proofRows.length) pdf.table(['Supplier', 'Jira', 'Status (Carbon Desk)', 'As stated by the supplier', 'Files on the task'], proofRows, [16, 8, 24, 26, 14]);
  else pdf.text('No supplier records for this request.');

  pdf.heading(ready ? '7. Method, sources and limits' : '5. Method, sources and limits');
  pdf.text('Certificates per tonne = SEE - (CBAM factor x cross-sectoral correction factor x benchmark). With no actual data, SEE is the EU default value for the good and country plus the yearly mark-up, and the Column B benchmark applies. With actual data, SEE is the producer\'s own direct emissions per tonne plus, for each precursor, tonnes used x the precursor\'s SEE; an unverified or missing precursor figure is replaced by its default value with mark-up.', { size: 9 });
  pdf.space(3).text(`Values used: CBAM factor ${n(result.default.cbamFactor, 3)}, correction factor ${n(result.default.cscf, 3)}, default value ${n(result.default.defaultValue.value, 3)} t CO2e/t (${result.default.defaultValue.matchedCn}, ${result.default.country || settings.country}), mark-up ${n(result.default.markup * 100, 0)}%.`, { size: 9 });
  pdf.space(3).text('Sources: Commission Implementing Regulation (EU) 2025/2547; European Commission default values and benchmark workbooks; Guidance No. 3 and No. 4 (DG TAXUD); Implementing Decision (EU) 2026/1862.', { size: 9 });
  pdf.space(3).text('Limits: this sheet is a working paper prepared with the Carbon Desk app. It is not the operator\'s emissions report and not a verification report. Only direct emissions are calculated (iron, steel and aluminium goods). Biomass, process emissions without fuel and carbon prices paid in the country of origin are not included.', { size: 9 });
  for (const w of (result.warnings || []).slice(0, 6)) pdf.space(2).text(`Note: ${w}`, { size: 9, gray: 0.35 });

  // The same summary as one CSV row, with the template's column names.
  const columns = [
    ['Production process from which the products arise', product.sector],
    ['CN Code', product.cn],
    ['CN Name', product.description],
    ['Product name', product.name],
    ['SEE (direct) t CO2e/unit', see],
    ['SEE (indirect) t CO2e/unit', ''],
    ['SEE (total) t CO2e/unit', see],
    ['Unit (t or MWh)', 't'],
    ['Share of emissions by default value', share],
    ['Specific free allocation SEFA (t CO2e / t of good)', sefa],
    ['Year of production', request.year],
    ['Producer', settings.companyName],
    ['Country', request.country || settings.country],
    ['Status', status],
    ['Prepared', date],
  ];
  const csv = `${columns.map(([k]) => csvCell(k)).join(',')}\r\n${columns.map(([, v]) => csvCell(v)).join(',')}\r\n`;

  const stem = `CBAM data sheet ${request.issueKey} ${date}`;
  return { status, verified, pdf: pdf.build(), pdfName: `${stem}.pdf`, csv, csvName: `${stem}.csv` };
}

// The same sheet, handed straight to the person's browser. Nothing is stored and Jira is not changed.
export async function downloadReport(ctx, requestId) {
  const settings = await getSettings(ctx.store);
  const loaded = await loadRequest(ctx.store, requestId);
  if (!settings || !loaded) return fail('unknown_request', 'This request no longer exists.', {});
  const result = computeResult(settings, loaded.request, loaded.tasks);
  if (!result.default) return fail('no_result', result.error?.message || 'The number could not be calculated.', {});
  const report = buildReport({ settings, ...loaded, result, now: ctx.now(), preparedBy: ctx.user?.displayName });
  return ok({ name: report.pdfName, status: report.status, base64: report.pdf.toString('base64') });
}

// Builds the sheet and attaches it to the request's Jira work item, where the team and the proof are.
export async function attachReport(ctx, requestId) {
  const settings = await getSettings(ctx.store);
  const loaded = await loadRequest(ctx.store, requestId);
  if (!settings || !loaded) return fail('unknown_request', 'This request no longer exists.', {});
  const { request, tasks } = loaded;
  const result = computeResult(settings, request, tasks);
  if (!result.default) return fail('no_result', result.error?.message || 'The number could not be calculated.', {});
  if ((request.reports || []).length >= MAX_REPORTS) {
    return fail('too_many_reports', `This request already has ${MAX_REPORTS} data sheets. Delete old ones from the Jira work item, or start a new request.`, {});
  }

  const report = buildReport({ settings, request, tasks, result, now: ctx.now(), preparedBy: ctx.user?.displayName });
  const pdf = await ctx.jira.attach(request.issueKey, { filename: report.pdfName, contentType: 'application/pdf', bytes: report.pdf });
  if (!pdf.ok) return pdf;
  const warnings = [];
  const csv = await ctx.jira.attach(request.issueKey, { filename: report.csvName, contentType: 'text/csv', bytes: Buffer.from(report.csv, 'utf8') });
  if (!csv.ok) warnings.push(`The CSV copy could not be attached: ${csv.error.message}`);
  const comment = await ctx.jira.comment(
    request.issueKey,
    doc(p(b('Data sheet for the buyer attached: '), report.pdfName), p(report.status), p(`Prepared in Carbon Desk by ${ctx.user?.displayName || 'a team member'}.`))
  );
  if (!comment.ok) warnings.push(`Jira comment: ${comment.error.message}`);

  const record = { at: ctx.now().toISOString(), by: ctx.user?.displayName || null, pdfName: report.pdfName, csvName: csv.ok ? report.csvName : null, status: report.status, verified: report.verified };
  await withLock(ctx.store, `request:${request.id}`, async () => {
    const latest = (await ctx.store.get(`request:${request.id}`)) || request;
    latest.reports = [...(latest.reports || []), record];
    await ctx.store.set(`request:${request.id}`, latest);
  });
  return ok(record, warnings);
}
