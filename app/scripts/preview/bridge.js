// Stand-in for @forge/bridge, used only by the local preview and the tests. Calls go to the real
// resolvers running on sample data; links and Rovo are recorded instead of opened.

const hooks = () => window.__previewHooks || {};

export async function invoke(name, payload) {
  if (hooks().invoke) return hooks().invoke(name, payload);
  const res = await fetch(`/invoke/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}) });
  return res.json();
}

const record = (kind, value) => (window.__calls = window.__calls || []).push([kind, value]);

export const view = { theme: { enable: async () => record('theme', true) } };
export const router = { open: async (to) => record('open', to), navigate: async (to) => record('navigate', to) };
export const rovo = {
  isEnabled: async () => hooks().rovo !== false,
  open: async (payload) => record('rovo', payload),
};
