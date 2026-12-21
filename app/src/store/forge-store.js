// The real store: Forge key-value storage, hosted by Atlassian with the customer's data.
// Same interface as memory-store.mjs: get, set, del, list(prefix).

import { kvs, WhereConditions } from '@forge/kvs';

const PAGE = 20;

export const forgeStore = {
  get: (key) => kvs.get(key),
  set: (key, value) => kvs.set(key, value),
  del: (key) => kvs.delete(key),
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
