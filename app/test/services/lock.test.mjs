import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withLock } from '../../src/services/lock.mjs';
import { memoryStore } from '../../src/store/memory-store.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('only one writer is inside a lock at a time, and a counter survives 50 writers', async () => {
  const store = memoryStore({ counter: { n: 0 } });
  let inside = 0;
  let most = 0;
  await Promise.all(
    Array.from({ length: 50 }, () =>
      withLock(store, 'counter', async () => {
        inside += 1;
        most = Math.max(most, inside);
        const value = await store.get('counter');
        await sleep(1);
        await store.set('counter', { n: value.n + 1 });
        inside -= 1;
      })
    )
  );
  assert.equal(most, 1);
  assert.equal((await store.get('counter')).n, 50);
  assert.equal((await store.list('lock:')).length, 0);
});

test('the lock is released when the work throws, and the result is passed through', async () => {
  const store = memoryStore();
  await assert.rejects(withLock(store, 'x', async () => { throw new Error('boom'); }), /boom/);
  assert.equal(await withLock(store, 'x', async () => 42), 42);
});

test('an abandoned lock is cleared by the next writer', async () => {
  const store = memoryStore({ 'lock:x': { owner: 'dead', until: Date.now() - 1 } });
  assert.equal(await withLock(store, 'x', async () => 'done'), 'done');
});

test('a store that cannot lock writes nothing and says to try again', async () => {
  const store = memoryStore();
  store.claim = async () => { throw new Error('rate limited'); };
  let ran = false;
  const errors = console.error;
  console.error = () => {};
  try {
    const result = await withLock(store, 'x', async () => { ran = true; });
    assert.equal(result.error.code, 'busy');
    assert.equal(ran, false);
  } finally {
    console.error = errors;
  }
});
