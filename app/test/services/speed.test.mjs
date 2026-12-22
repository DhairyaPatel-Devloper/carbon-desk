// The first screen waits for "bootstrap". These tests keep its reads side by side: they count how
// many steps follow one another, not milliseconds, so they do not depend on the machine.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildResolvers } from '../../src/resolvers.mjs';
import { exporter } from '../helpers/world.mjs';

// Wraps every call so that it takes one tick of a shared step counter; calls made together share a step.
function stepped(world) {
  const count = { steps: 0, open: false };
  const wait = async () => {
    if (!count.open) {
      count.open = true;
      setTimeout(() => {
        count.open = false;
        count.steps += 1;
      }, 5);
    }
    await new Promise((resolve) => setTimeout(resolve, 6));
  };
  const wrap = (target) => new Proxy(target, { get: (o, key) => (typeof o[key] === 'function' ? async (...args) => (await wait(), o[key](...args)) : o[key]) });
  const { ctx } = world;
  return { count, api: buildResolvers({ store: wrap(ctx.store), jira: wrap(ctx.jira), formUrl: ctx.formUrl, now: ctx.now }) };
}

test('the first screen is ready after a few steps, and says the same as before', async () => {
  const world = await exporter();
  const plain = buildResolvers({ store: world.ctx.store, jira: world.ctx.jira, formUrl: world.ctx.formUrl, now: world.ctx.now });
  await plain.loadSample();
  const { api, count } = stepped(world);
  const boot = await api.bootstrap();
  assert.equal(boot.ok, true);
  assert.ok(count.steps <= 6, `${count.steps} steps one after another`);
  assert.equal(boot.value.suppliers.length, 3);
  assert.equal(boot.value.products.length, 3);
  assert.equal(boot.value.requests.length, 2);
  assert.equal(boot.value.projects.length, 2);
  assert.equal(boot.value.sampleLoaded, true);
});

test('a person without access still gets no data and changes nothing', async () => {
  const world = await exporter({ permissions: { ADMINISTER: false, ADMINISTER_PROJECTS: false, BROWSE_PROJECTS: false, CREATE_ISSUES: false } });
  const api = buildResolvers({ store: world.ctx.store, jira: world.ctx.jira, formUrl: world.ctx.formUrl, now: world.ctx.now });
  const boot = await api.bootstrap();
  assert.deepEqual([boot.value.settings, boot.value.suppliers, boot.value.products, boot.value.requests, boot.value.projects], [null, [], [], [], []]);
  assert.equal((await api.saveSupplier({ name: 'X', country: 'India' })).error.code, 'forbidden');
});
