// The supplier's page: plain HTML that works on a phone, with no outside files.
// Everything a person typed is escaped before it is put on the page.

import { ERRORS, FIELD_LABELS, LANGS, LOCALES, STRINGS } from './strings.mjs';

export const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// A date such as 2027-01-15 in the reader's language: 15 January 2027.
export const longDate = (iso, lang) => {
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString(LOCALES[lang] || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => esc(values[key] ?? ''));

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#F7F8F9;color:#172B4D;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans","Noto Sans Devanagari","Noto Sans Gujarati",sans-serif}
main{max-width:640px;margin:0 auto;padding:16px}
.top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:4px 0 12px}
.brand{font-weight:700;color:#0C66E4;letter-spacing:.2px}
.langs a{color:#44546F;text-decoration:none;padding:6px 8px;border-radius:6px;font-size:14px}
.langs a.on{background:#E9F2FF;color:#0C66E4;font-weight:600}
.card{background:#fff;border:1px solid #DCDFE4;border-radius:12px;padding:20px;margin-bottom:16px}
h1{font-size:22px;line-height:1.25;margin:0 0 8px}
p{margin:0 0 10px}
.muted{color:#626F86;font-size:14px}
.field{margin:18px 0 0}
label.q,legend{display:block;font-weight:600;margin:0 0 6px;padding:0}
fieldset{border:0;padding:0;margin:18px 0 0}
input[type=text],input[type=number],select,textarea{width:100%;font:inherit;padding:12px;border:2px solid #8590A2;border-radius:8px;background:#fff;color:inherit}
input:focus,select:focus,textarea:focus{outline:3px solid #85B8FF;border-color:#0C66E4}
textarea{min-height:84px}
.opt{display:flex;align-items:center;gap:10px;padding:12px;border:2px solid #DCDFE4;border-radius:8px;margin:0 0 8px;font-weight:400;cursor:pointer}
.opt input{width:20px;height:20px;margin:0;flex:none}
.help{color:#626F86;font-size:14px;margin:6px 0 0}
.bad input,.bad select,.bad textarea{border-color:#C9372C}
.box{border-radius:8px;padding:12px 14px;margin:0 0 16px}
.err{background:#FFECEB;border:1px solid #FD9891;color:#5D1F1A}
.warn{background:#FFF7D6;border:1px solid #E2B203;color:#533F04}
.okb{background:#DCFFF1;border:1px solid #4BCE97;color:#164B35}
button{width:100%;margin-top:22px;padding:14px;font:inherit;font-weight:600;color:#fff;background:#0C66E4;border:0;border-radius:8px;cursor:pointer}
button[disabled]{background:#8590A2}
dl{margin:0}dt{color:#626F86;font-size:14px;margin-top:10px}dd{margin:0;font-weight:600;word-break:break-word}
.hide{display:none}
`;

function shell({ lang, t, body, token, script, nonce }) {
  const langs = Object.entries(LANGS)
    .map(([code, name]) => `<a href="?t=${encodeURIComponent(token || '')}&amp;lang=${code}" lang="${code}"${code === lang ? ' class="on" aria-current="true"' : ''}>${esc(name)}</a>`)
    .join('');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${esc(t.title)}</title>
<style>${CSS}</style>
</head>
<body>
<main>
<div class="top"><span class="brand">Carbon Desk</span><nav class="langs" aria-label="Language">${token ? langs : ''}</nav></div>
${body}
</main>
${script ? `<script nonce="${nonce}">${script}</script>` : ''}
</body>
</html>`;
}

export function messagePage({ lang, kind, company }) {
  const t = STRINGS[lang];
  const title = t[`${kind}_title`];
  const text = fill(t[`${kind}_body`], { company });
  return shell({ lang, t, token: null, body: `<div class="card"><h1>${esc(title)}</h1><p>${text}</p></div>` });
}

const field = (name, errors, inner) => `<div class="field${errors.field === name ? ' bad' : ''}">${inner}</div>`;

export function formPage({ lang, token, nonce, company, material, cn, year, years, dueDate, routes, countries, values = {}, error = null, returned = null, proofs = [], hadFile = false }) {
  const t = STRINGS[lang];
  const v = (key) => esc(values[key] ?? '');
  const errors = error || {};
  const checked = (key, value) => (String(values[key] ?? '') === value ? ' checked' : '');
  const selected = (key, value) => (String(values[key] ?? '') === String(value) ? ' selected' : '');
  // The message in the reader's language where there is one, with the field it is about.
  const errorText = error ? (ERRORS[lang] && ERRORS[lang][error.code]) || error.message : '';
  const errorField = error && error.field && FIELD_LABELS[error.field] ? t[FIELD_LABELS[error.field]] : '';

  const body = `
<div class="card">
<h1>${esc(t.title)}</h1>
<p>${fill(t.intro, { company, material, cn, year })}</p>
${dueDate ? `<p class="muted">${fill(t.due, { date: longDate(dueDate, lang) })}</p>` : ''}
</div>
${returned ? `<div class="box warn" role="status"><strong>${fill(t.returned, { company })}</strong><br>${esc(returned)}</div>` : ''}
${error ? `<div class="box err" role="alert" id="error"><strong>${esc(t.error_top)}</strong><br>${esc(errorText)}${errorField ? `<br><span class="muted">${esc(errorField)}</span>` : ''}${hadFile ? `<br>${esc(t.attach_again)}` : ''}</div>` : ''}
<form class="card" method="post" action="?t=${encodeURIComponent(token)}&amp;lang=${lang}" id="f" novalidate>
<fieldset${errors.field === 'answer' ? ' class="bad"' : ''}>
<legend>${esc(t.q_answer)}</legend>
<label class="opt"><input type="radio" name="answer" value="number"${checked('answer', 'number')}> ${esc(t.a_number)}</label>
<label class="opt"><input type="radio" name="answer" value="no_number"${checked('answer', 'no_number')}> ${esc(t.a_no)}</label>
</fieldset>

<div id="yes">
${field('see', errors, `<label class="q" for="see">${esc(t.see_label)}</label><input type="text" inputmode="decimal" id="see" name="see" value="${v('see')}" autocomplete="off"><p class="help">${esc(t.see_help)}</p>`)}
${
  routes.length
    ? field('route', errors, `<label class="q" for="route">${esc(t.route_label)}</label><select id="route" name="route"><option value="">${esc(t.choose)}</option>${routes.map((r) => `<option value="${esc(r.letter)}"${selected('route', r.letter)}>${esc(r.label)}</option>`).join('')}</select><p class="help">${esc(t.route_help)}</p>`)
    : ''
}
${field('period', errors, `<label class="q" for="period">${esc(t.period_label)}</label><select id="period" name="period">${years.map((y, i) => `<option value="${y}"${selected('period', y) || (values.period === undefined && i === 0 ? ' selected' : '')}>${y}</option>`).join('')}</select>`)}
${field('installation', errors, `<label class="q" for="installation">${esc(t.plant_label)}</label><input type="text" id="installation" name="installation" value="${v('installation')}" maxlength="120">`)}
${field('country', errors, `<label class="q" for="country">${esc(t.country_label)}</label><select id="country" name="country"><option value="">${esc(t.choose)}</option>${countries.map((c) => `<option value="${esc(c)}"${selected('country', c)}>${esc(c)}</option>`).join('')}</select>`)}
<fieldset${errors.field === 'verified' ? ' class="bad"' : ''}>
<legend>${esc(t.verified_label)}</legend>
<label class="opt"><input type="radio" name="verified" value="yes"${checked('verified', 'yes')}> ${esc(t.yes)}</label>
<label class="opt"><input type="radio" name="verified" value="no"${checked('verified', 'no')}> ${esc(t.no)}</label>
</fieldset>
<div id="ver">${field('verifierName', errors, `<label class="q" for="verifierName">${esc(t.verifier_label)}</label><input type="text" id="verifierName" name="verifierName" value="${v('verifierName')}" maxlength="120">`)}</div>
${field('proof', errors, `<label class="q" for="proofFile">${esc(t.proof_label)}</label><input type="file" id="proofFile" accept="application/pdf,image/jpeg,image/png"><input type="hidden" name="proofData" id="proofData"><input type="hidden" name="proofName" id="proofName"><p class="help">${esc(t.proof_help)}</p>${proofs.length ? `<p class="help">${fill(t.proof_have, { files: proofs.join(', ') })}</p>` : ''}<p class="help" id="proofMsg" role="status"></p><noscript><p class="help">${esc(t.proof_nojs)}</p></noscript>`)}
</div>

<div id="no">
<p class="help">${esc(t.no_help)}</p>
${field('millName', errors, `<label class="q" for="millName">${esc(t.mill_label)}</label><input type="text" id="millName" name="millName" value="${v('millName')}" maxlength="120">`)}
${field('millContact', errors, `<label class="q" for="millContact">${esc(t.mill_contact)}</label><input type="text" id="millContact" name="millContact" value="${v('millContact')}" maxlength="120">`)}
</div>

${field('contactName', errors, `<label class="q" for="contactName">${esc(t.name_label)}</label><input type="text" id="contactName" name="contactName" value="${v('contactName')}" maxlength="80" autocomplete="name">`)}
${field('contact', errors, `<label class="q" for="contact">${esc(t.contact_label)}</label><input type="text" id="contact" name="contact" value="${v('contact')}" maxlength="100">`)}
${field('note', errors, `<label class="q" for="note">${esc(t.note_label)}</label><textarea id="note" name="note" maxlength="1000">${v('note')}</textarea>`)}
<button type="submit" id="send">${esc(t.submit)}</button>
</form>
<p class="muted">${fill(t.privacy, { company })}</p>`;

  const script = `(function(){
var T=${JSON.stringify({ ready: t.proof_ready, big: t.proof_big, sending: t.sending }).replace(/</g, '\\u003c')};
var MAX=${3 * 1024 * 1024};
var f=document.getElementById('f'),yes=document.getElementById('yes'),no=document.getElementById('no');
var file=document.getElementById('proofFile'),data=document.getElementById('proofData'),name=document.getElementById('proofName'),msg=document.getElementById('proofMsg'),send=document.getElementById('send');
var busy=false;
var ver=document.getElementById('ver');
function show(){var a=(f.querySelector('input[name=answer]:checked')||{}).value;yes.className=a==='number'?'':'hide';no.className=a==='no_number'?'':'hide';var v=(f.querySelector('input[name=verified]:checked')||{}).value;ver.className=v==='yes'?'':'hide';}
Array.prototype.forEach.call(f.querySelectorAll('input[name=verified]'),function(r){r.addEventListener('change',show);});
Array.prototype.forEach.call(f.querySelectorAll('input[name=answer]'),function(r){r.addEventListener('change',show);});
show();
function done(b64,n){data.value=b64;name.value=n;msg.textContent=T.ready.replace('{file}',n);busy=false;send.disabled=false;}
function tooBig(){data.value='';name.value='';file.value='';msg.textContent=T.big;busy=false;send.disabled=false;}
function read(blob,n){if(blob.size>MAX){tooBig();return;}var r=new FileReader();r.onload=function(){done(String(r.result).split(',')[1]||'',n);};r.onerror=tooBig;r.readAsDataURL(blob);}
function shrink(x){var u=URL.createObjectURL(x),img=new Image();img.onload=function(){var s=Math.min(1,1800/Math.max(img.width,img.height));if(s===1&&x.size<=MAX){URL.revokeObjectURL(u);read(x,x.name);return;}var c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){if(b){read(b,x.name);}else{tooBig();}},'image/jpeg',0.8);};img.onerror=function(){URL.revokeObjectURL(u);read(x,x.name);};img.src=u;}
file.addEventListener('change',function(){var x=file.files&&file.files[0];data.value='';name.value='';msg.textContent='';if(!x){return;}busy=true;send.disabled=true;if(/^image\\//.test(x.type)){shrink(x);}else{read(x,x.name);}});
f.addEventListener('submit',function(e){if(busy){e.preventDefault();return;}send.disabled=true;send.textContent=T.sending;});
var er=document.getElementById('error');if(er&&er.scrollIntoView){er.scrollIntoView();}
})();`;

  return shell({ lang, t, token, body, script, nonce });
}

export function thanksPage({ lang, token, company, material, data, proofs, warnings = [] }) {
  const t = STRINGS[lang];
  const rows = [];
  if (data.answer === 'number') {
    rows.push([t.see_label, data.see], [t.route_label, data.routeLabel || data.route], [t.period_label, data.period], [t.plant_label, data.installation], [t.country_label, data.country], [t.verified_label, data.verified ? t.yes : t.no], [t.verifier_label, data.verifierName]);
    if (proofs.length) rows.push([t.proof_label, proofs.join(', ')]);
  } else {
    rows.push([t.q_answer, t.a_no], [t.mill_label, data.millName], [t.mill_contact, data.millContact]);
  }
  rows.push([t.name_label, data.contactName], [t.contact_label, data.contact], [t.note_label, data.note]);
  const list = rows
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`)
    .join('');
  const body = `
<div class="box okb" role="status"><strong>${esc(t.thanks_title)}</strong><br>${fill(t.thanks_body, { company })}</div>
${warnings.map((w) => `<div class="box warn">${esc(w)}</div>`).join('')}
<div class="card"><h1>${esc(t.thanks_sent)}</h1><p class="muted">${esc(material)}</p><dl>${list}</dl></div>
<p class="muted">${fill(t.privacy, { company })}</p>`;
  return shell({ lang, t, token, body });
}
