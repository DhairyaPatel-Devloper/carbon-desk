// An in-memory store with the same small interface as the Forge store.
// Used by the tests and by local previews; never used in the deployed app.

const clone = (v) => (v === undefined ? undefined : structuredClone(v));

export function memoryStore(seed = {}) {
  const map = new Map(Object.entries(seed).map(([k, v]) => [k, clone(v)]));
  return {
    async get(key) {
      return clone(map.get(key));
    },
    async set(key, value) {
      map.set(key, clone(value));
    },
    async del(key) {
      map.delete(key);
    },
    async list(prefix) {
      return [...map.entries()]
        .filter(([k]) => k.startsWith(prefix))
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, value]) => ({ key, value: clone(value) }));
    },
    size() {
      return map.size;
    },
  };
}
