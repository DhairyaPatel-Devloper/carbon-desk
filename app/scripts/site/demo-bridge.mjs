// Stand-in for @forge/bridge on the docs site's live preview. The real backend calls run in the
// browser on an in-memory store and a stand-in Jira, so nothing is saved and nothing is sent.

import { buildResolvers } from '../../src/resolvers.mjs';
import { makeJira } from '../../src/jira/client.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { memoryStore } from '../../src/store/memory-store.mjs';
import { fakeJiraTransport } from '../../test/helpers/fake-jira.mjs';

// The sample's dates are fixed, so the preview's clock is fixed too and the numbers match the guide.
const NOW = '2026-12-22T09:00:00Z';

let ready;
function world() {
  if (!ready) {
    ready = (async () => {
      const fake = fakeJiraTransport();
      const ctx = {
        store: memoryStore(),
        jira: makeJira(fake.request),
        user: { accountId: 'acc-1', displayName: 'You (preview)' },
        now: () => new Date(NOW),
        formUrl: async () => 'https://supplier-form.invalid/preview',
      };
      const api = buildResolvers({ store: ctx.store, jira: ctx.jira, formUrl: ctx.formUrl, now: ctx.now });
      await saveSettings(ctx, { companyName: 'Harbor Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
      await api.loadSample();
      return api;
    })();
  }
  return ready;
}

export async function invoke(name, payload) {
  const api = await world();
  if (!api[name]) return { ok: false, error: { message: 'unknown call' } };
  // Through JSON both ways, as a real call over the bridge would be.
  return JSON.parse(JSON.stringify(await api[name](JSON.parse(JSON.stringify(payload || {})), {})));
}

function note(title, text) {
  let box = document.getElementById('preview-note');
  if (!box) {
    box = document.createElement('div');
    box.id = 'preview-note';
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  box.textContent = '';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const span = document.createElement('span');
  span.textContent = text;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.addEventListener('click', () => box.remove());
  box.append(strong, span, close);
}

const describe = (to) => {
  const url = String(to || '');
  if (url.startsWith('/browse/')) return ['In Jira this opens the work item', `${url.slice('/browse/'.length)} opens in Jira with its tasks, comments and proof files. The preview has no Jira behind it.`];
  if (url.includes('supplier-form')) return ['In Jira this opens the supplier form', 'A public page for one supplier and one request, opened with a private link. It is served by Forge, so it is not part of this preview.'];
  if (/^mailto:|mail\.google\.com|outlook\.office\.com/.test(url)) return ['In Jira this opens the email, ready to send', 'It is addressed to the mill and carries its private link. You send it from your own address.'];
  return ['In Jira this opens a link', url];
};

export const view = { theme: { enable: async () => {} } };
export const router = {
  open: async (to) => note(...describe(to)),
  navigate: async (to) => note(...describe(to)),
};
export const rovo = {
  isEnabled: async () => true,
  open: async (payload) => note('In Jira this opens Rovo chat', payload?.prompt ? `The Carbon Desk agent is asked: "${payload.prompt}"` : 'The Carbon Desk agent opens, ready for a question.'),
};
