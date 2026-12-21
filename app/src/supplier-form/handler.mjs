// The public endpoint behind a supplier's private link.
// It has no Jira login: the long random token in the link is the only key, and it opens one task only.

import { randomBytes } from 'node:crypto';
import { listCountries, routeOptions } from '../engine/catalogue.mjs';
import { ROUTE_LABELS } from '../engine/constants.mjs';
import { resolveToken, submitSupplierAnswer } from '../services/requests.mjs';
import { answerYears } from '../services/supplier-answer.mjs';
import { formPage, messagePage, thanksPage } from './page.mjs';
import { pickLang } from './strings.mjs';

export const MAX_BODY_CHARS = 6 * 1024 * 1024; // a 3 MB file as base64 inside a form body, with room to spare

const first = (value) => (Array.isArray(value) ? value[0] : value);

function html(statusCode, body, nonce) {
  const csp = [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    nonce ? `script-src 'nonce-${nonce}'` : "script-src 'none'",
    'img-src blob: data:',
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
  return {
    statusCode,
    headers: {
      'Content-Type': ['text/html; charset=utf-8'],
      'Content-Security-Policy': [csp],
      'X-Content-Type-Options': ['nosniff'],
      'X-Frame-Options': ['DENY'],
      'Referrer-Policy': ['no-referrer'],
      'Cache-Control': ['no-store'],
    },
    body,
  };
}

function formValues(task) {
  const d = task.data;
  if (!d) return {};
  return {
    answer: d.answer,
    see: d.see,
    route: d.route,
    period: d.period,
    installation: d.installation,
    country: d.country,
    verified: d.verified === undefined ? undefined : d.verified ? 'yes' : 'no',
    verifierName: d.verifierName,
    millName: d.millName,
    // The link may be passed on to the mill, so the earlier person's name, phone, email and note
    // are not shown again. They are asked for afresh.
  };
}

// ctx: { store, jira (acting as the app), now }
export async function handleSupplierForm(req, ctx) {
  const lang = pickLang(first(req?.queryParameters?.lang));
  const token = first(req?.queryParameters?.t);
  const method = String(req?.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return { statusCode: 405, headers: { Allow: ['GET, POST'], 'Content-Type': ['text/plain; charset=utf-8'] }, body: 'Method not allowed' };
  }

  const resolved = await resolveToken(ctx.store, token, ctx.now());
  if (!resolved.ok) return html(404, messagePage({ lang, kind: 'invalid' }));
  const { settings, request, task, input } = resolved.value;
  const company = settings.companyName;
  if (task.status === 'accepted') return html(200, messagePage({ lang, kind: 'closed', company }));

  const nonce = randomBytes(16).toString('base64');
  const routes = routeOptions(input.cn, request.year);
  const page = (statusCode, values, error, hadFile = false) =>
    html(
      statusCode,
      formPage({
        lang,
        token,
        nonce,
        company,
        material: input.name,
        cn: input.cn,
        year: request.year,
        years: answerYears(request.year, ctx.now().getUTCFullYear()),
        hadFile,
        dueDate: request.dueDate,
        routes,
        countries: listCountries(),
        values,
        error,
        returned: task.returned?.reason || null,
        proofs: (task.proofs || []).filter((x) => !x.stale).map((x) => x.filename),
      }),
      nonce
    );

  if (method === 'GET') return page(200, formValues(task), null);

  const raw = typeof req.body === 'string' ? req.body : '';
  if (raw.length > MAX_BODY_CHARS) {
    return page(413, {}, { field: 'proof', message: 'The file is too large. Send a PDF or photo under 3 MB.' });
  }
  const params = new URLSearchParams(raw);
  const form = {};
  for (const key of ['answer', 'see', 'route', 'period', 'installation', 'country', 'verified', 'verifierName', 'millName', 'millContact', 'contactName', 'contact', 'note']) {
    const value = params.get(key);
    if (value !== null) form[key] = value;
  }
  const proofData = params.get('proofData');
  const proof = proofData ? { name: (params.get('proofName') || 'proof').slice(0, 200), data: proofData } : null;

  const sent = await submitSupplierAnswer(ctx, token, form, proof);
  if (!sent.ok) {
    if (sent.error.code === 'link_invalid') return html(404, messagePage({ lang, kind: 'invalid' }));
    if (sent.error.code === 'closed') return html(200, messagePage({ lang, kind: 'closed', company }));
    if (sent.error.code === 'too_many_submissions') return html(429, messagePage({ lang, kind: 'busy', company }));
    return page(400, form, { field: sent.error.field || null, code: sent.error.code, message: sent.error.message }, Boolean(proof));
  }
  const data = sent.value.task.data;
  return html(
    200,
    thanksPage({
      lang,
      token,
      company,
      material: input.name,
      data: { ...data, routeLabel: data.route ? ROUTE_LABELS[data.route] : null },
      proofs: (sent.value.task.proofs || []).filter((x) => !x.stale).map((x) => x.filename),
      warnings: sent.warnings.filter((w) => !/^Jira /.test(w)),
    })
  );
}
