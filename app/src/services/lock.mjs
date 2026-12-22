// A short lock around "read a record, change it, write it back", so two writers cannot undo
// each other (for example a supplier's upload landing while someone accepts the answer).
// It is built on the store's atomic "write only if the key does not exist".
// Only storage work happens inside a lock; slow Jira calls stay outside.

import { randomBytes } from 'node:crypto';
import { fail } from '../engine/result.mjs';

const HOLD_MS = 20000; // far longer than any locked section; after this a lock counts as abandoned
const WAIT_MS = 8000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withLock(store, name, run) {
  const key = `lock:${name}`;
  const owner = randomBytes(8).toString('hex');
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    let mine;
    try {
      mine = await store.claim(key, { owner, until: Date.now() + HOLD_MS }, 120);
    } catch (err) {
      // Without a lock a write could undo someone else's, so nothing is written.
      console.error('lock unavailable:', err?.message || err);
      return fail('busy', 'The change could not be saved safely just now. Please try again in a minute.', {});
    }
    if (mine) {
      try {
        return await run();
      } finally {
        try {
          const current = await store.get(key);
          if (current?.owner === owner) await store.del(key);
        } catch {
          // The lock expires by itself.
        }
      }
    }
    const held = await store.get(key);
    if (held && held.until < Date.now()) {
      // Its holder never finished. Exactly one waiter may clear this particular lock.
      if (await store.claim(`${key}:clear:${held.owner}`, { at: Date.now() }, 3600).catch(() => false)) {
        const again = await store.get(key);
        if (again?.owner === held.owner) await store.del(key);
      }
      continue;
    }
    if (Date.now() > deadline) {
      return fail('busy', 'Someone else is changing this at the same moment. Please try again.', {});
    }
    await sleep(60 + Math.floor(Math.random() * 120));
  }
}
