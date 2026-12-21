// One way to call the backend from the screens. It never throws: every answer is
// { ok: true, value, warnings } or { ok: false, error: { message } }.

import { invoke } from '@forge/bridge';

export async function call(name, payload) {
  try {
    const result = await invoke(name, payload || {});
    if (result && typeof result.ok === 'boolean') return result;
    return { ok: false, error: { code: 'bad_answer', message: 'The app gave an unexpected answer. Refresh the page and try again.' } };
  } catch {
    return { ok: false, error: { code: 'unreachable', message: 'The app did not answer in time. Reload the page before you try again: part of the work may already be done.' } };
  }
}
