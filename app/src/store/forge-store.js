// The real store: Forge key-value storage, hosted by Atlassian with the customer's data.
// Same interface as memory-store.mjs: get, set, del, list(prefix), claim(key, value, ttlSeconds).

import { kvs, WhereConditions } from '@forge/kvs';

const PAGE = 20;

export const forgeStore = {
  get: (key) => kvs.get(key),
  set: (key, value) => kvs.set(key, value),
  del: (key) => kvs.delete(key),
  // Writes the key only if it does not exist yet (an atomic "first one wins").
  // Returns true when this call created it. The key expires by itself after ttlSeconds.
  async claim(key, value, ttlSeconds = 3600) {
    try {
      await kvs.set(key, value, { keyPolicy: 'FAIL_IF_EXISTS', ttl: { value: ttlSeconds, unit: 'SECONDS' } });
      return true;
    } catch (err) {
      const status = err?.responseDetails?.status;
      if (status === 409 || /EXIST|CONFLICT/i.test(`${err?.code || ''} ${err?.message || ''}`)) return false;
      throw err;
    }
  },
  async list(prefix) {
    const out = [];
    let cursor;
    do {
      let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(PAGE);
      if (cursor) query = query.cursor(cursor);
      const page = await query.getMany();
      for (const row of page.results || []) out.push({ key: row.key, value: row.value });
      cursor = page.nextCursor;
    } while (cursor);
    return out;
  },
};
