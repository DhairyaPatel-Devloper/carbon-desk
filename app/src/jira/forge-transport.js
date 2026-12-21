// Runs the Jira calls inside Forge, either as the signed-in user or as the app itself.

import api, { assumeTrustedRoute } from '@forge/api';

function transport(requester) {
  return async (method, path, { json, body, headers } = {}) => {
    const init = { method, headers: { Accept: 'application/json', ...(headers || {}) } };
    if (json !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(json);
    } else if (body !== undefined) {
      init.body = body;
    }
    // Paths are built by jira/client.mjs from fixed prefixes and encoded values only.
    const res = await requester.requestJira(assumeTrustedRoute(path), init);
    const raw = await res.text();
    let data = null;
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch {
        data = { message: raw.slice(0, 300) };
      }
    }
    return { status: res.status, data };
  };
}

export const asUserTransport = () => transport(api.asUser());
export const asAppTransport = () => transport(api.asApp());
