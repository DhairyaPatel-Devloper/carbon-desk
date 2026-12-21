import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildResolvers } from '../../src/resolvers.mjs';
import { reminderFor, runReminders } from '../../src/services/reminders.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { adfText } from '../helpers/fake-jira.mjs';
import { context } from '../helpers/world.mjs';

const request = { buyerName: 'Nordbolt GmbH', dueDate: '2027-01-10' };
const open = { status: 'open', kind: 'supplier', supplierName: 'Mill B' };

test('open tasks are reminded 7, 3, 1 and 0 days before the due date, then every third day when late', () => {
  const on = (today, task = open) => reminderFor(task, request, today);
  assert.equal(on('2027-01-01'), null); // 9 days left
  assert.match(on('2027-01-03'), /is due in 7 days \(2027-01-10\)\. Mill B has not answered yet/);
  assert.equal(on('2027-01-04'), null);
  assert.match(on('2027-01-07'), /in 3 days/);
  assert.match(on('2027-01-09'), /is due tomorrow/);
  assert.match(on('2027-01-10'), /is due today/);
  assert.equal(on('2027-01-11'), null);
  assert.match(on('2027-01-13'), /was due 3 days ago/);
  assert.match(on('2027-01-07', { status: 'open', kind: 'fuel' }), /These figures are still needed/);
  assert.equal(reminderFor(open, request, '2027-01-07', '2027-01-07'), null); // once a day at most
  assert.equal(on('2027-01-07', { ...open, status: 'accepted' }), null);
});

test('an answer that waits for a check is flagged every second day', () => {
  const waiting = { status: 'submitted', kind: 'supplier', supplierName: 'Mill A', data: { submittedAt: '2027-01-02T09:00:00Z' } };
  assert.equal(reminderFor(waiting, request, '2027-01-03'), null);
  assert.match(reminderFor(waiting, request, '2027-01-04'), /Mill A's answer has been waiting for a check for 2 days/);
  assert.equal(reminderFor(waiting, request, '2027-01-05'), null);
});

test('a run comments on the right Jira tasks once, and not again the same day', async () => {
  const w = context();
  await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  await api.loadSample(); // loaded on 2026-12-21: Nordbolt due in 10 days, Baltic in 4
  w.clock.now = new Date('2026-12-24T03:00:00Z'); // Nordbolt 7 days left, Baltic 1 day left
  const before = w.fake.state.comments.length;
  const first = await runReminders(w.ctx);
  // Nordbolt: Mill B still open (1). Mill A waiting for 3 days: not a multiple of 2 (0). Baltic: fuel, production, Mill B (3).
  assert.deepEqual(first.value, { requests: 2, tasks: 7, reminded: 4, failed: 0 });
  const texts = w.fake.state.comments.slice(before).map((c) => adfText(c.body));
  assert.equal(texts.filter((t) => /Baltic Fixings AB \(sample\) is due tomorrow/.test(t)).length, 3);
  assert.equal(texts.filter((t) => /Nordbolt GmbH \(sample\) is due in 7 days/.test(t)).length, 1);
  const again = await runReminders(w.ctx);
  assert.equal(again.value.reminded, 0);
  // The reminder keeps its marks in its own keys and never rewrites a task.
  assert.equal((await w.ctx.store.list('reminded:')).length, 4);
  for (const row of await w.ctx.store.list('task:')) assert.equal(row.value.lastReminderOn, undefined);
});

test('a run on an app that is not set up does nothing', async () => {
  const w = context();
  assert.deepEqual((await runReminders(w.ctx)).value, { requests: 0, tasks: 0, reminded: 0, failed: 0 });
});
