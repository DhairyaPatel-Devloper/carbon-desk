// A buyer's request for a carbon number: the Jira work it creates, the data collected for it
// and the private links sent to suppliers.
//
// Storage keys
//   request:<id>            the request with a snapshot of the product at the time it was created
//   task:<requestId>:<id>   one data task (own fuel, own production, or one supplier)
//   token:<sha256>          maps a supplier link to its task; the link itself is never stored
//   issue:<jira issue id>   maps a Jira work item back to its request and task

import { readProof } from './proof-reader.mjs';
import { FIRST_YEAR, LAST_YEAR, FUEL_BY_KEY } from '../engine/constants.mjs';
import { totalFuelEmissions } from '../engine/fuels.mjs';
import { fail, ok, r6 } from '../engine/result.mjs';
import { b, doc, facts, h, note, p, ul } from '../jira/adf.mjs';
import { TOKEN_PATTERN, hashToken, newId, newToken, sameHash } from './ids.mjs';
import { withLock } from './lock.mjs';
import { getProduct } from './products.mjs';
import { getSupplier } from './suppliers.mjs';
import { computeResult, inputKind, summarise } from './results.mjs';
import { getSettings } from './settings.mjs';
import { checkProof, checkSupplierAnswer } from './supplier-answer.mjs';
import * as v from './validate.mjs';

export const MAX_REQUESTS = 200;
export const LINK_DAYS = 21;
export const MAX_SUBMISSIONS = 20;
export const MAX_FUEL_LINES = 12;
export const MAX_ACTION_TASKS = 30;
const LABEL = 'carbon-desk';

const requestKey = (id) => `request:${id}`;
const taskKey = (requestId, id) => `task:${requestId}:${id}`;
const tokenKey = (hash) => `token:${hash}`;
const issueKey = (issueId) => `issue:${issueId}`;

const validId = (id, prefix) => typeof id === 'string' && new RegExp(`^${prefix}_[a-f0-9]{12}$`).test(id);

// What the screens may see of a task: everything except the link hash.
export function publicTask(task) {
  const { tokenHash, ...rest } = task;
  return { ...rest, hasLink: Boolean(tokenHash) };
}

function inOrder(request, rows) {
  const byId = new Map(rows.map((r) => [r.value.id, r.value]));
  return request.taskIds.map((id) => byId.get(id)).filter(Boolean);
}

const loadTasks = async (store, request) => inOrder(request, await store.list(`task:${request.id}:`));

export async function loadRequest(store, id) {
  if (!validId(id, 'req')) return null;
  const [request, rows] = await Promise.all([store.get(requestKey(id)), store.list(`task:${id}:`)]);
  if (!request) return null;
  return { request, tasks: inOrder(request, rows) };
}

function progress(tasks) {
  const done = tasks.filter((x) => x.status === 'accepted').length;
  const waiting = tasks.filter((x) => x.status === 'submitted').length;
  return { total: tasks.length, done, waiting, open: tasks.length - done - waiting };
}

function view(settings, request, tasks, { full }) {
  const result = computeResult(settings, request, tasks);
  const base = {
    request,
    progress: progress(tasks),
    summary: summarise(result),
  };
  if (!full) return base;
  return { ...base, tasks: tasks.map((x) => ({ ...publicTask(x), counts: x.kind === 'supplier' ? inputKind(x) : null })), result };
}

export async function listRequests(ctx, known = null) {
  const settings = known || (await getSettings(ctx.store));
  if (!settings) return ok([]);
  const rows = await ctx.store.list('request:');
  const out = [];
  for (let i = 0; i < rows.length; i += 20) {
    out.push(...(await Promise.all(rows.slice(i, i + 20).map(async (row) => view(settings, row.value, await loadTasks(ctx.store, row.value), { full: false })))));
  }
  out.sort((a, b2) => (a.request.dueDate < b2.request.dueDate ? -1 : a.request.dueDate > b2.request.dueDate ? 1 : a.request.createdAt < b2.request.createdAt ? -1 : 1));
  return ok(out);
}

export async function getRequest(ctx, id) {
  const [settings, loaded] = await Promise.all([getSettings(ctx.store), loadRequest(ctx.store, id)]);
  if (!settings || !loaded) return fail('unknown_request', 'This request no longer exists.', {});
  return ok(view(settings, loaded.request, loaded.tasks, { full: true }));
}

// ---- creating a request -----------------------------------------------------------------

function pickTypes(types) {
  const standard = types.filter((x) => !x.subtask && x.level === 0);
  // Match the English name Jira keeps for a work type, so a site in another language still gets "Task".
  const parent = standard.find((x) => (x.untranslatedName || x.name).toLowerCase() === 'task') || standard[0] || types.find((x) => !x.subtask);
  const child = types.find((x) => x.subtask) || null;
  return { parent, child };
}

function taskSpecs(request) {
  const product = request.product;
  if (!product.actualSupported) return [];
  const specs = [
    {
      kind: 'fuel',
      title: `Fuel burned in ${request.year} (${product.name})`,
      body: doc(
        p(`List the fuel burned in furnaces, ovens and boilers to make this product in ${request.year}: furnace oil, gas, coal, coke and so on. Take the quantities from the purchase bills.`),
        p('Leave out diesel for generators and vehicles. If the same fuel also makes other products, enter the total here and, under Production, the tonnes of all those products together.'),
        p('Enter it in Carbon Desk: Apps > Carbon Desk > open this request > Fuel.'),
        note('Electricity is not counted for iron, steel and aluminium goods under the EU rule, so it is not asked for.')
      ),
    },
    {
      kind: 'production',
      title: `Tonnes produced in ${request.year}: ${product.name}`,
      body: doc(
        p(`Enter the tonnes of ${product.name} made in ${request.year}. If the fuel entered also made other products, enter the tonnes of all of them together. It must cover the same period as the fuel figures.`),
        p('Enter it in Carbon Desk: Apps > Carbon Desk > open this request > Production.')
      ),
    },
  ];
  for (const input of product.inputs) {
    if (input.source !== 'supplier') continue;
    specs.push({
      kind: 'supplier',
      inputId: input.id,
      supplierId: input.supplierId,
      supplierName: input.supplierName,
      inputName: input.name,
      title: `Supplier data: ${input.name} from ${input.supplierName}`,
      body: doc(
        p(`Ask ${input.supplierName} for the embedded emissions of the ${input.name} they supply (CN ${input.cn}), in tonnes of CO2e per tonne, and for the verifier's report if they have one.`),
        p('Send them their private link: Apps > Carbon Desk > open this request > Supplier link. They can answer on a phone without a Jira account.'),
        note('The link is not written here on purpose, so that only the people you send it to can use it. Their answer and proof file will appear on this work item.')
      ),
    });
  }
  return specs;
}

async function issueFor(ctx, { settings, request, types, spec }) {
  const make = (type, asChild) =>
    ctx.jira.createIssue({
      projectKey: settings.projectKey,
      issueTypeId: type.id,
      summary: asChild ? spec.title : `${request.issueKey}: ${spec.title}`,
      description: spec.body,
      parentKey: asChild ? request.issueKey : undefined,
      dueDate: request.dueDate,
      labels: [LABEL],
    });
  let created = await make(types.child || types.parent, Boolean(types.child));
  // Some projects refuse their sub-task type (a required extra field, for example). The main work
  // type worked a moment ago for the request itself, so use it rather than leave the task without a home.
  if (!created.ok && types.child && created.error.status === 400) created = await make(types.parent, false);
  if (created.ok) await ctx.store.set(`issuekey:${created.value.key}`, { requestId: request.id });
  return created;
}

async function freshLink(ctx, task, request) {
  if (task.tokenHash) await ctx.store.del(tokenKey(task.tokenHash));
  const token = newToken();
  // A link lives 21 days, and never dies before two weeks after the date the answer is due.
  const dueEnd = new Date(`${request.dueDate}T23:59:59Z`).getTime() + 14 * 86400000;
  const expires = new Date(Math.max(ctx.now().getTime() + LINK_DAYS * 86400000, Number.isNaN(dueEnd) ? 0 : dueEnd)).toISOString();
  task.tokenHash = hashToken(token);
  task.tokenExpires = expires;
  task.submissions = 0; // a new link is a fresh start
  await ctx.store.set(tokenKey(task.tokenHash), { requestId: request.id, taskId: task.id, expires });
  const baseUrl = await ctx.formUrl();
  return { taskId: task.id, supplierName: task.supplierName, inputName: task.inputName, url: `${baseUrl}?t=${token}`, expires };
}

export async function createRequest(ctx, input) {
  const settings = await getSettings(ctx.store);
  if (!settings) return fail('not_set_up', 'Finish the company settings first.', {});
  const checked = v.all({
    buyerName: v.text(input?.buyerName, { field: 'buyerName', label: 'Buyer', max: 120 }),
    buyerRef: v.text(input?.buyerRef, { field: 'buyerRef', label: 'Buyer reference', max: 60, required: false }),
    quantityT: v.number(input?.quantityT, { field: 'quantityT', label: 'Quantity in tonnes', min: 0, max: 1e6, moreThanMin: true }),
    year: v.number(input?.year, { field: 'year', label: 'Year', min: FIRST_YEAR, max: LAST_YEAR }),
    dueDate: v.isoDate(input?.dueDate, { field: 'dueDate', label: 'Due date' }),
    note: v.text(input?.note, { field: 'note', label: 'Note', max: 1000, required: false, multiline: true }),
  });
  if (!checked.ok) return checked;
  const value = checked.value;
  if (!Number.isInteger(value.year)) return fail('bad_year', 'Year must be a whole year.', { field: 'year' });
  const product = await getProduct(ctx.store, input?.productId);
  if (!product) return fail('unknown_product', 'Choose a product.', { field: 'productId' });
  if ((await ctx.store.list('request:')).length >= MAX_REQUESTS) {
    return fail('too_many', `This version holds up to ${MAX_REQUESTS} requests. Remove finished ones first.`, {});
  }

  // A supplier's name or country may have changed since the product was saved; the country
  // decides which EU default applies, so the current record wins.
  const inputs = await Promise.all(
    product.inputs.map(async (x) => {
      const supplier = x.source === 'supplier' ? await getSupplier(ctx.store, x.supplierId) : null;
      return supplier ? { ...x, supplierName: supplier.name, country: supplier.country } : x;
    })
  );

  const typeList = await ctx.jira.issueTypes(settings.projectId);
  if (!typeList.ok) return typeList;
  const types = pickTypes(typeList.value);
  if (!types.parent) return fail('no_issue_type', `Project ${settings.projectKey} has no work type the app can use.`, {});

  const request = {
    id: newId('req'),
    ...value,
    product: { ...product, inputs },
    // Country and price are fixed when the request is made, so a later change in Settings does not
    // silently rewrite a number that was already sent to a buyer.
    country: settings.country,
    priceEur: settings.priceEur ?? null,
    taskIds: [],
    actionTasks: [],
    issueKey: null,
    issueId: null,
    createdAt: ctx.now().toISOString(),
    createdBy: ctx.user?.displayName || null,
  };
  // Save first. If storage is not working, nothing is created in Jira and a retry makes no duplicate.
  await ctx.store.set(requestKey(request.id), request);

  const parent = await ctx.jira.createIssue({
    projectKey: settings.projectKey,
    issueTypeId: types.parent.id,
    summary: `Carbon number for ${value.buyerName}: ${value.quantityT} t ${product.name} (${value.year})`,
    description: doc(
      p(b(value.buyerName), ' asked ', b(settings.companyName), ' for the carbon number of this product under the EU carbon border rule (CBAM). The carbon number is the CO2 released to make one tonne of it, including the bought metal.'),
      facts([
        ['Product', `${product.name} (CN ${product.cn})`],
        ['Quantity', `${value.quantityT} t`],
        ['Year', value.year],
        ['Buyer reference', value.buyerRef],
        ['Due', value.dueDate],
        ['Note', value.note],
      ]),
      h('What happens next'),
      ul(
        product.actualSupported
          ? ['Each person who holds a piece of the data gets a task under this work item.', 'Suppliers answer through a private link and attach their proof.', 'Carbon Desk calculates the number with the EU method and shows how far it is below the EU default value.']
          : ['For this kind of good the app shows the EU default value and its cost. Actual numbers are calculated for iron, steel and aluminium goods.']
      ),
      note('Managed by the Carbon Desk app. Open Apps > Carbon Desk to see the number and what is still missing.')
    ),
    dueDate: value.dueDate,
    labels: [LABEL],
  });
  if (!parent.ok) {
    await ctx.store.del(requestKey(request.id));
    return parent;
  }
  request.issueKey = parent.value.key;
  request.issueId = parent.value.id;
  try {
    await ctx.store.set(requestKey(request.id), request);
    await ctx.store.set(issueKey(request.issueId), { requestId: request.id, taskId: null });
    await ctx.store.set(`issuekey:${request.issueKey}`, { requestId: request.id });
  } catch (err) {
    // The work item exists but could not be linked. Say so on the work item, so nobody waits on it.
    await bestEffort([], 'Jira comment', ctx.jira.comment(request.issueKey, doc(p('Carbon Desk created this work item but could not save the request. It is safe to delete. Please start the request again.'))));
    await ctx.store.del(requestKey(request.id)).catch(() => {});
    throw err;
  }

  // The tasks are independent of each other, so their Jira work items are created side by side.
  // That keeps a request with several suppliers well inside the time one call may take.
  const warnings = [];
  if (value.dueDate < ctx.now().toISOString().slice(0, 10)) warnings.push('The due date is in the past. Check it with the buyer.');
  const planned = taskSpecs(request).map((spec) => ({ spec, id: newId('tsk') }));
  request.taskIds = planned.map((x) => x.id);
  await ctx.store.set(requestKey(request.id), request);
  const built = await Promise.all(
    planned.map(async ({ spec, id }) => {
      const task = {
        id,
        requestId: request.id,
        kind: spec.kind,
        title: spec.title,
        inputId: spec.inputId || null,
        supplierId: spec.supplierId || null,
        supplierName: spec.supplierName || null,
        inputName: spec.inputName || null,
        issueKey: null,
        issueId: null,
        status: 'open',
        data: null,
        proofs: [],
        submissions: 0,
        createdAt: request.createdAt,
      };
      let warning = null;
      let link = null;
      try {
        const created = await issueFor(ctx, { settings, request, types, spec });
        if (created.ok) {
          task.issueKey = created.value.key;
          task.issueId = created.value.id;
          await ctx.store.set(issueKey(task.issueId), { requestId: request.id, taskId: task.id });
        } else {
          warning = `The Jira task "${spec.title}" could not be created: ${created.error.message}`;
        }
        link = task.kind === 'supplier' ? await freshLink(ctx, task, request) : null;
      } catch (err) {
        warning = `The task "${spec.title}" was only partly set up: ${String(err?.message || err).slice(0, 120)}`;
      }
      try {
        await ctx.store.set(taskKey(request.id, task.id), task);
      } catch {
        // One more try: a task that is listed but not stored would be missing from the request.
        try {
          await ctx.store.set(taskKey(request.id, task.id), task);
        } catch (err) {
          warning = `The task "${spec.title}" could not be saved: ${String(err?.message || err).slice(0, 120)}. Delete this request and start it again.`;
          link = null;
        }
      }
      return { task, link, warning };
    })
  );
  const tasks = built.map((x) => x.task);
  const links = built.map((x) => x.link).filter(Boolean);
  for (const x of built) if (x.warning) warnings.push(x.warning);

  return ok({ ...view(settings, request, tasks, { full: true }), links }, warnings);
}

// ---- the exporter's own data ---------------------------------------------------------------

async function bestEffort(warnings, what, promise) {
  try {
    const r = await promise;
    if (r && r.ok === false) warnings.push(`${what}: ${r.error.message}`);
    return r;
  } catch (err) {
    warnings.push(`${what}: ${String(err?.message || err).slice(0, 120)}`);
    return null;
  }
}

// Moves the Jira task to a done status. If its workflow has no such step from where it stands,
// the person is told, so Jira does not quietly say something else than the app.
async function finishIssue(ctx, warnings, key) {
  const moved = await bestEffort(warnings, 'Jira status', ctx.jira.moveTo(key, 'done'));
  if (!moved?.ok || moved.value.moved) return;
  const now = await ctx.jira.issueStatus(key);
  if (now.ok && now.value.category !== 'done') warnings.push(`The answer is saved, but Jira task ${key} is still "${now.value.status}": its workflow has no step to a done status from there. Move it in Jira.`);
}

async function loadTask(store, requestId, taskId) {
  const loaded = await loadRequest(store, requestId);
  if (!loaded || !validId(taskId, 'tsk')) return null;
  const task = loaded.tasks.find((x) => x.id === taskId);
  return task ? { ...loaded, task } : null;
}

// Reads the task again inside a short lock, lets `change` edit it, and writes it back.
// Two writers therefore never undo each other. `change` may return a failure to stop.
async function updateTask(ctx, requestId, taskId, change) {
  return withLock(ctx.store, `task:${requestId}:${taskId}`, async () => {
    const task = await ctx.store.get(taskKey(requestId, taskId));
    if (!task) return fail('unknown_task', 'This task no longer exists.', {});
    const stop = await change(task);
    if (stop && stop.ok === false) return stop;
    await ctx.store.set(taskKey(requestId, taskId), task);
    return ok(task);
  });
}

const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

export async function saveOwnData(ctx, requestId, taskId, input) {
  const found = await loadTask(ctx.store, requestId, taskId);
  if (!found || !['fuel', 'production'].includes(found.task.kind)) return fail('unknown_task', 'This task no longer exists.', {});
  const { request } = found;
  let data;
  let line;

  if (found.task.kind === 'fuel') {
    const lines = Array.isArray(input?.fuels) ? input.fuels : [];
    if (lines.length > MAX_FUEL_LINES) return fail('too_many_lines', `List at most ${MAX_FUEL_LINES} fuels.`, { field: 'fuels' });
    if (lines.length === 0 && input?.noFuel !== true) {
      return fail('no_fuel_lines', 'Add each fuel burned in the year, or tick "No fuel is burned in this factory".', { field: 'fuels' });
    }
    const total = totalFuelEmissions(lines);
    if (!total.ok) return total;
    data = {
      fuels: total.value.lines.map((x, i) => ({ fuel: x.fuel, quantity: x.quantity ?? Number(lines[i].quantity), unit: x.unit, kgPerUnit: total.value.lines[i].userConversion?.kgPerUnit })),
      tCO2: r6(total.value.tCO2),
      verified: input?.verified === true,
    };
    if (data.verified && request.year > ctx.now().getUTCFullYear()) {
      return fail('year_not_started', `${request.year} has not started, so there are no figures for it to verify. Untick "verified".`, { field: 'verifierName' });
    }
    if (data.verified) {
      // "Verified" is a statement by a named person about a named report, kept on the Jira task.
      const named = v.all({
        verifierName: v.text(input?.verifierName, { field: 'verifierName', label: 'Name of the accredited verifier', max: 120 }),
        reportRef: v.text(input?.reportRef, { field: 'reportRef', label: 'Verification report (number or date)', max: 120 }),
      });
      if (!named.ok) return named;
      data.verifierName = named.value.verifierName;
      data.reportRef = named.value.reportRef;
      // The statement also covers the tonnes the fuel is divided by.
      const made = found.tasks.find((x) => x.kind === 'production')?.data?.outputT;
      if (made !== undefined) data.verifiedOutputT = made;
    }
    line = lines.length
      ? `Fuel entered: ${data.fuels.map((x) => `${x.quantity} ${x.unit} ${FUEL_BY_KEY[x.fuel].name.toLowerCase()}`).join(', ')}. That is ${data.tCO2} t CO2 with the official factors.`
      : 'No fuel is burned in this factory.';
    line += data.verified
      ? ` ${ctx.user?.displayName || 'A team member'} states that these figures were verified by ${data.verifierName} (report: ${data.reportRef}). Attach that report to this work item. Carbon Desk has not checked it.`
      : ' Not verified: until an accredited verifier has checked these figures, the buyer pays on the EU default value.';
  } else {
    const output = v.number(input?.outputT, { field: 'outputT', label: 'Tonnes produced', min: 0, max: 1e7, moreThanMin: true });
    if (!output.ok) return output;
    data = { outputT: output.value };
    line = `Production entered: ${output.value} t of ${request.product.name} in ${request.year}.`;
  }

  const saved = await updateTask(ctx, request.id, taskId, (task) => {
    task.data = { ...data, savedAt: ctx.now().toISOString(), savedBy: ctx.user?.displayName || null };
    task.status = 'accepted';
  });
  if (!saved.ok) return saved;
  const task = saved.value;

  const warnings = [];
  const fuelTask = found.tasks.find((x) => x.kind === 'fuel');
  if (task.kind === 'production' && fuelTask?.data?.verified) {
    const covered = await updateTask(ctx, request.id, fuelTask.id, (fuel) => {
      // Entered for the first time after the statement: the statement is taken to cover it.
      if (fuel.data?.verified && fuel.data.verifiedOutputT === undefined) fuel.data.verifiedOutputT = data.outputT;
    });
    if (covered.ok && covered.value.data?.verified && covered.value.data.verifiedOutputT !== data.outputT) {
      const notice = `The verification was given for ${covered.value.data.verifiedOutputT} t. The tonnes have changed, so the number is an estimate again. Save the fuel figures again once a verifier has checked the new tonnes.`;
      warnings.push(notice);
      line += ` ${notice}`;
    }
  }
  if (task.issueKey) {
    await Promise.all([
      bestEffort(warnings, 'Jira comment', ctx.jira.comment(task.issueKey, doc(p(line), p(`Entered in Carbon Desk by ${ctx.user?.displayName || 'a team member'}.`)))),
      finishIssue(ctx, warnings, task.issueKey),
    ]);
  }
  const fresh = await getRequest(ctx, request.id);
  return fresh.ok ? ok(fresh.value, warnings) : fresh;
}

// ---- supplier links and answers ------------------------------------------------------------

export async function newSupplierLink(ctx, requestId, taskId) {
  const found = await loadTask(ctx.store, requestId, taskId);
  if (!found || found.task.kind !== 'supplier') return fail('unknown_task', 'This task no longer exists.', {});
  let link;
  const updated = await updateTask(ctx, found.request.id, taskId, async (task) => {
    if (task.status === 'accepted') return fail('closed', 'This answer has been accepted, so the link is closed.', {});
    link = await freshLink(ctx, task, found.request);
    return null;
  });
  return updated.ok ? ok(link) : updated;
}

const GONE = () => fail('link_invalid', 'This link is not valid any more. Ask the company that sent it for a new one.', {});

// Finds the task a supplier link points to. Every failure looks the same from outside.
export async function resolveToken(store, token, now) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return GONE();
  const hash = hashToken(token);
  const entry = await store.get(tokenKey(hash));
  if (!entry || !entry.expires || new Date(entry.expires).getTime() < now.getTime()) return GONE();
  const found = await loadTask(store, entry.requestId, entry.taskId);
  if (!found || !found.task.tokenHash || !sameHash(found.task.tokenHash, hash)) return GONE();
  const settings = await getSettings(store);
  if (!settings) return GONE();
  const input = found.request.product.inputs.find((x) => x.id === found.task.inputId);
  if (!input) return GONE();
  return ok({ settings, request: found.request, task: found.task, input });
}

// Proof files that still stand behind the answer on file (not replaced, not returned).
export const currentProofs = (task) => (task?.proofs || []).filter((x) => !x.stale);

// Is this the same statement as the one already on file? If not, earlier proof files no longer back it.
function sameAnswer(stored, answer) {
  if (!stored || stored.answer !== answer.answer) return false;
  if (answer.answer !== 'number') return true;
  return ['see', 'period', 'installation', 'country', 'route'].every((key) => stored[key] === answer[key]);
}

export async function submitSupplierAnswer(ctx, token, form, proofInput) {
  const resolved = await resolveToken(ctx.store, token, ctx.now());
  if (!resolved.ok) return resolved;
  const { request, task: seen, input } = resolved.value;
  const closed = () => fail('closed', 'Your answer has already been accepted. Nothing more is needed.', {});
  if (seen.status === 'accepted') return closed();
  const tokenHash = hashToken(token);
  const stillThisLink = (task) => Boolean(task.tokenHash) && sameHash(task.tokenHash, tokenHash);

  const answer = checkSupplierAnswer(form, { cn: input.cn, year: request.year, thisYear: ctx.now().getUTCFullYear(), country: input.country });
  if (!answer.ok) return answer;
  const proof = checkProof(proofInput);
  if (!proof.ok) return proof;
  const proofNeeded = () => fail('proof_needed', 'Attach the verification report (PDF or photo). Without it the figure counts as an estimate.', { field: 'proof' });
  const claimsVerified = answer.value.answer === 'number' && answer.value.verified;
  // A report sent earlier only backs this answer if the answer is the same one.
  if (claimsVerified && !proof.value && !(sameAnswer(seen.data, answer.value) && currentProofs(seen).length)) return proofNeeded();
  // If the task's own Jira work item is missing, the file goes on the request's work item instead.
  const fileHome = seen.issueKey || request.issueKey;
  if (proof.value && !fileHome) {
    return fail('file_not_stored', 'Your file could not be stored. Please ask the company that sent the link.', { field: 'proof' });
  }

  // Count the attempt before anything is uploaded, so many answers sent at once cannot pass the limit.
  const counted = await updateTask(ctx, request.id, seen.id, (task) => {
    if (!stillThisLink(task)) return GONE();
    if (task.status === 'accepted') return closed();
    if ((task.submissions || 0) >= MAX_SUBMISSIONS) return fail('too_many_submissions', 'This link has been used too many times. Ask for a new one.', {});
    task.submissions = (task.submissions || 0) + 1;
    return null;
  });
  if (!counted.ok) return counted;

  const warnings = [...answer.warnings];
  let uploaded = null;
  if (proof.value) {
    const attached = await bestEffort(warnings, 'File', ctx.jira.attach(fileHome, proof.value));
    if (!attached?.ok) return fail('file_not_stored', 'Your file could not be stored. Please try again in a minute.', { field: 'proof' });
    uploaded = { filename: attached.value.filename, size: proof.value.size, attachmentId: attached.value.id, at: ctx.now().toISOString(), on: fileHome };
  }

  // What the file itself says, for the person who checks it. It never changes the answer.
  const check = uploaded ? await readProof(proof.value, answer.value) : null;
  if (check) uploaded.check = check;

  // Write onto the task as it is now: if it was accepted or its link replaced meanwhile, stop.
  const saved = await updateTask(ctx, request.id, seen.id, (task) => {
    if (!stillThisLink(task)) return GONE();
    if (task.status === 'accepted') return closed();
    const same = sameAnswer(task.data, answer.value);
    const proofs = (task.proofs || []).map((x) => (same || x.stale ? x : { ...x, stale: true }));
    if (uploaded) proofs.push(uploaded);
    if (claimsVerified && !proofs.some((x) => !x.stale)) return proofNeeded();
    task.data = { ...answer.value, submittedAt: ctx.now().toISOString() };
    task.proofs = proofs;
    task.status = 'submitted';
    task.returned = null;
    return null;
  });
  if (!saved.ok) return saved;
  const task = saved.value;

  if (task.issueKey) {
    const d = task.data;
    const files = currentProofs(task);
    const body =
      d.answer === 'number'
        ? doc(
            p(b(`${task.supplierName} answered through their private link.`)),
            facts([
              ['Emissions', `${d.see} t CO2e per tonne of ${input.name}`],
              ['Year covered', d.period],
              ['Plant', `${oneLine(d.installation)}, ${d.country}`],
              ['Production route', d.route],
              ['Checked by an accredited verifier', d.verified ? 'Yes, according to the supplier' : 'No'],
              ['Proof files for this answer', files.length ? files.map((x) => x.filename).join(', ') : 'none'],
              ['Filled in by (as typed by the supplier)', `${oneLine(d.contactName)} (${oneLine(d.contact)})`],
              ['Note (as typed by the supplier)', oneLine(d.note)],
            ]),
            d.country !== input.country ? note(`The supplier says the plant is in ${d.country}, but this supplier is registered in ${input.country}. Check which is right.`, 'warning') : null,
            d.lowForRoute ? note(d.lowForRoute, 'warning') : null,
            d.period !== request.year ? note(`The figure covers ${d.period}, but the request is for ${request.year}. Check that the metal was made in ${d.period}.`, 'warning') : null,
            note('Check the figure and the proof, then accept or return it in Carbon Desk. Until it is accepted with a verification report, the EU default value still applies.', 'warning')
          )
        : doc(
            p(b(`${task.supplierName} answered: they do not have this number.`)),
            facts([
              ['Mill or producer (as typed by the supplier)', oneLine(d.millName)],
              ['Mill contact (as typed by the supplier)', oneLine(d.millContact)],
              ['Filled in by (as typed by the supplier)', `${oneLine(d.contactName)} (${oneLine(d.contact)})`],
              ['Note (as typed by the supplier)', oneLine(d.note)],
            ]),
            note('The EU default value applies to this input until a figure arrives. You can send the same link to the mill.', 'warning')
          );
    await Promise.all([
      bestEffort(warnings, 'Jira comment', ctx.jira.comment(task.issueKey, body)),
      bestEffort(warnings, 'Jira status', ctx.jira.moveTo(task.issueKey, 'indeterminate')),
    ]);
  }
  return ok({ task: publicTask(task), request, input }, warnings);
}

export async function reviewSupplierAnswer(ctx, requestId, taskId, input) {
  const found = await loadTask(ctx.store, requestId, taskId);
  if (!found || found.task.kind !== 'supplier') return fail('unknown_task', 'This task no longer exists.', {});
  const { request } = found;
  const decision = v.oneOf(input?.decision, ['accept', 'return'], { field: 'decision', label: 'Decision' });
  if (!decision.ok) return decision;
  const reason = v.text(input?.reason, { field: 'reason', label: 'Reason', max: 500, required: decision.value === 'return', multiline: true });
  if (!reason.ok) return reason;

  const who = ctx.user?.displayName || 'a team member';
  let reviewed;
  const updated = await updateTask(ctx, request.id, taskId, (task) => {
    if (task.status !== 'submitted') return fail('nothing_to_review', 'There is no new answer to check.', {});
    // The decision must be about the answer the person was looking at, not one that arrived since.
    if (typeof input?.submittedAt !== 'string' || input.submittedAt !== task.data?.submittedAt) {
      return fail('answer_changed', 'The supplier sent a new answer after you opened this page. The page has the new one now; please check it again.', {});
    }
    reviewed = task.data;
    if (decision.value === 'accept') {
      task.status = 'accepted';
      task.reviewedAt = ctx.now().toISOString();
      task.reviewedBy = who;
    } else {
      task.returned = { data: task.data, reason: reason.value, at: ctx.now().toISOString(), by: who };
      task.data = null;
      task.status = 'open';
      task.proofs = (task.proofs || []).map((x) => ({ ...x, stale: true })); // they backed the returned answer
    }
    return null;
  });
  if (!updated.ok) {
    if (updated.error.code !== 'answer_changed') return updated;
    const fresh = await getRequest(ctx, request.id);
    return fail('answer_changed', updated.error.message, { latest: fresh.ok ? fresh.value : null });
  }
  const task = updated.value;

  let line;
  if (decision.value === 'accept') {
    const kind = inputKind(task);
    const what = reviewed.answer === 'number' ? `${reviewed.see} t CO2e per tonne for ${reviewed.period}, ${oneLine(reviewed.installation)}, ${reviewed.country}` : null;
    const files = currentProofs(task).map((x) => x.filename).join(', ');
    line =
      kind === 'verified'
        ? `Accepted by ${who} as verified, on the attached report (${files}): ${what}. Carbon Desk now uses it in place of the EU default value for this input.`
        : kind === 'estimate'
          ? `Accepted by ${who} as an estimate: ${what}. The EU default value still applies until a verification report is attached.`
          : `Closed by ${who}: no figure from this supplier, so the EU default value applies.`;
  } else {
    line = `Returned to the supplier by ${who}: ${oneLine(reason.value)}`;
  }
  const warnings = [];
  if (task.issueKey) {
    await Promise.all([
      bestEffort(warnings, 'Jira comment', ctx.jira.comment(task.issueKey, doc(p(line)))),
      decision.value === 'accept' ? finishIssue(ctx, warnings, task.issueKey) : bestEffort(warnings, 'Jira status', ctx.jira.moveTo(task.issueKey, 'new')),
    ]);
  }
  const fresh = await getRequest(ctx, request.id);
  return fresh.ok ? ok(fresh.value, warnings) : fresh;
}

// An accepted estimate (or "no figure") can be opened again, so the supplier can send the verifier's report later.
export async function reopenSupplierTask(ctx, requestId, taskId) {
  const found = await loadTask(ctx.store, requestId, taskId);
  if (!found || found.task.kind !== 'supplier') return fail('unknown_task', 'This task no longer exists.', {});
  const who = ctx.user?.displayName || 'a team member';
  const updated = await updateTask(ctx, found.request.id, taskId, async (task) => {
    if (task.status !== 'accepted') return fail('not_accepted', 'This task is already open.', {});
    if (inputKind(task) === 'verified') return fail('already_verified', 'This figure is already accepted as verified. Return it only by starting a new request.', {});
    if (task.tokenHash) await ctx.store.del(tokenKey(task.tokenHash));
    task.tokenHash = null;
    task.status = 'open';
    task.reopenedAt = ctx.now().toISOString();
    task.reopenedBy = who;
    return null;
  });
  if (!updated.ok) return updated;
  const warnings = [];
  if (updated.value.issueKey) {
    await Promise.all([
      bestEffort(warnings, 'Jira comment', ctx.jira.comment(updated.value.issueKey, doc(p(`Opened again by ${who}, so the supplier can send a verified figure with the verifier's report. Make a new private link in Carbon Desk.`)))),
      bestEffort(warnings, 'Jira status', ctx.jira.moveTo(updated.value.issueKey, 'new')),
    ]);
  }
  const fresh = await getRequest(ctx, found.request.id);
  return fresh.ok ? ok(fresh.value, warnings) : fresh;
}

// Creates the Jira work item of a task that has none (Jira refused it when the request was made).
export async function retryTaskIssue(ctx, requestId, taskId) {
  if (!validId(requestId, 'req') || !validId(taskId, 'tsk')) return fail('unknown_task', 'This task no longer exists.', {});
  // One at a time per task, so two clicks cannot make two work items.
  return withLock(ctx.store, `retry:${requestId}:${taskId}`, () => createMissingIssue(ctx, requestId, taskId));
}

async function createMissingIssue(ctx, requestId, taskId) {
  const settings = await getSettings(ctx.store);
  const found = await loadTask(ctx.store, requestId, taskId);
  if (!settings || !found) return fail('unknown_task', 'This task no longer exists.', {});
  if (found.task.issueKey) return getRequest(ctx, found.request.id);
  const spec = taskSpecs(found.request).find((x) => x.kind === found.task.kind && (x.inputId || null) === found.task.inputId);
  if (!spec) return fail('unknown_task', 'This task no longer exists.', {});
  const typeList = await ctx.jira.issueTypes(settings.projectId);
  if (!typeList.ok) return typeList;
  const created = await issueFor(ctx, { settings, request: found.request, types: pickTypes(typeList.value), spec });
  if (!created.ok) {
    return fail(created.error.code, `${created.error.message} If the work type in this project needs extra fields, choose another project in Settings or make those fields optional.`, {});
  }
  const updated = await updateTask(ctx, found.request.id, taskId, (task) => {
    task.issueKey = created.value.key;
    task.issueId = created.value.id;
    return null;
  });
  if (!updated.ok) return updated;
  await ctx.store.set(issueKey(created.value.id), { requestId: found.request.id, taskId });
  return getRequest(ctx, found.request.id);
}

// ---- actions and housekeeping ----------------------------------------------------------------

const money = (n) => (n === null || n === undefined ? null : `EUR ${Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 })}`);

export async function createActionTask(ctx, requestId, actionId) {
  const settings = await getSettings(ctx.store);
  if (!settings || !validId(requestId, 'req')) return fail('unknown_request', 'This request no longer exists.', {});
  // One at a time per request, so two clicks (or a person and the agent) cannot make two tasks.
  return withLock(ctx.store, `request:${requestId}`, async () => {
    const loaded = await loadRequest(ctx.store, requestId);
    if (!loaded) return fail('unknown_request', 'This request no longer exists.', {});
    const { request, tasks } = loaded;
    const existing = (request.actionTasks || []).find((x) => x.actionId === actionId);
    if (existing) return ok({ ...existing, already: true });
    if ((request.actionTasks || []).length >= MAX_ACTION_TASKS) return fail('too_many', 'This request already has many action tasks. Finish or delete some in Jira first.', {});
    const result = computeResult(settings, request, tasks);
    const action = result.ready ? result.actions.find((x) => x.id === actionId) : null;
    if (!action) return fail('unknown_action', 'This action is not on the list any more. Refresh and try again.', {});

    const typeList = await ctx.jira.issueTypes(settings.projectId);
    if (!typeList.ok) return typeList;
    const types = pickTypes(typeList.value);
    const created = await issueFor(ctx, {
      settings,
      request,
      types,
      spec: {
        title: action.title,
        body: doc(
          p(action.detail),
          facts([
            ['Saving for the buyer', action.status === 'calculated' ? `${money(action.savingPerTonneEur)} per tonne${action.savingTotalEur !== null ? `, ${money(action.savingTotalEur)} on this order` : ''}` : null],
            ['At stake', action.status === 'needs_number' ? `up to ${money(action.atStakePerTonneEur)} per tonne${action.atStakeTotalEur !== null ? `, ${money(action.atStakeTotalEur)} on this order` : ''}` : null],
            ['Proof needed', action.evidence],
          ]),
          note(action.status === 'calculated' ? 'Calculated by Carbon Desk with the EU method from the data entered for this request.' : 'No figure from the supplier yet, so this is the amount at stake, not a promised saving.')
        ),
      },
    });
    if (!created.ok) return created;
    const record = { actionId, issueKey: created.value.key, issueId: created.value.id, title: action.title, createdAt: ctx.now().toISOString() };
    const latest = (await ctx.store.get(requestKey(request.id))) || request;
    latest.actionTasks = [...(latest.actionTasks || []), record];
    await ctx.store.set(requestKey(request.id), latest);
    return ok(record);
  });
}

// Removes the request from the app. The Jira work items stay, as the team's record.
// Everything is found by prefix, so a request that was only half created is cleaned up too.
export async function removeRequest(ctx, id) {
  if (!validId(id, 'req')) return fail('unknown_request', 'This request no longer exists.', {});
  const request = await ctx.store.get(requestKey(id));
  if (!request) return fail('unknown_request', 'This request no longer exists.', {});
  for (const row of await ctx.store.list(`task:${id}:`)) {
    const task = row.value;
    if (task.tokenHash) await ctx.store.del(tokenKey(task.tokenHash));
    if (task.issueId) await ctx.store.del(issueKey(task.issueId));
    await ctx.store.del(row.key);
  }
  for (const row of await ctx.store.list(`reminded:${id}:`)) await ctx.store.del(row.key);
  for (const row of await ctx.store.list('issuekey:')) if (row.value?.requestId === id) await ctx.store.del(row.key);
  if (request.issueId) await ctx.store.del(issueKey(request.issueId));
  await ctx.store.del(requestKey(id));
  return ok({ id });
}

// For the panel on a Jira work item: which request and task does it belong to?
export async function forIssue(ctx, issueId) {
  if (typeof issueId !== 'string' || !/^\d{1,20}$/.test(issueId)) return ok(null);
  const entry = await ctx.store.get(issueKey(issueId));
  if (!entry) return ok(null);
  const full = await getRequest(ctx, entry.requestId);
  if (!full.ok) return ok(null);
  return ok({ ...full.value, taskId: entry.taskId });
}
