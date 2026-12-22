// Which Jira status a task is moved to, in projects whose workflow is not the plain one.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeJira } from '../../src/jira/client.mjs';
import { createRequest, saveOwnData } from '../../src/services/requests.mjs';
import { exporter } from '../helpers/world.mjs';

const step = (id, name, to, key) => ({ id, name, to: { name: to, statusCategory: { key } } });

async function chosen(transitions, category) {
  let sent = null;
  const jira = makeJira(async (method, path, { json } = {}) => {
    if (method === 'GET') return { status: 200, data: { transitions } };
    sent = json.transition.id;
    return { status: 204, data: null };
  });
  const r = await jira.moveTo('SD-1', category);
  assert.equal(r.ok, true);
  return sent;
}

test('in a service project the plain status is taken, not Cancelled or Pending', async () => {
  const steps = [step('1', 'Cancel request', 'Canceled', 'done'), step('2', 'Pending', 'Pending', 'indeterminate'), step('3', 'Start work', 'In progress', 'indeterminate'), step('4', 'Resolve this issue', 'Resolved', 'done')];
  assert.equal(await chosen(steps, 'done'), '4');
  assert.equal(await chosen(steps, 'indeterminate'), '3');
});

test('if only a second choice exists it is still used, and none is said as none', async () => {
  assert.equal(await chosen([step('2', 'Pending', 'Pending', 'indeterminate')], 'indeterminate'), '2');
  assert.equal(await chosen([step('2', 'Pending', 'Pending', 'indeterminate')], 'done'), null);
});

test('when the workflow has no step to done, the figure is saved and the person is told', async () => {
  const w = await exporter();
  const { ctx, product, fake } = w;
  const made = await createRequest(ctx, { buyerName: 'Buyer', productId: product.id, quantityT: 10, year: 2026, dueDate: '2027-01-10' });
  const task = made.value.tasks.find((t) => t.kind === 'production');
  fake.state.failNext = { match: /GET .*\/transitions/, status: 200, data: { transitions: [] } };
  const saved = await saveOwnData(ctx, made.value.request.id, task.id, { outputT: 100 });
  assert.equal(saved.ok, true);
  assert.equal(saved.value.tasks.find((t) => t.id === task.id).status, 'accepted');
  assert.match(saved.warnings.join(' '), new RegExp(`Jira task ${task.issueKey} is still "new"`));
});
