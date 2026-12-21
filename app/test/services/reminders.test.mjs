import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildResolvers } from '../../src/resolvers.mjs';
import { reminderFor, runReminders } from '../../src/services/reminders.mjs';
import { saveSettings } from '../../src/services/settings.mjs';
import { adfText } from '../helpers/fake-jira.mjs';
import { context } from '../helpers/world.mjs';

const request = { buyerName: 'Nordbolt GmbH', dueDate: '2027-01-10' };
const open = { status: 'open', kind: 'supplier', supplierName: 'Mill B' };

test('open tasks are reminded 7, 3, 1 and 0 days before the due date, then every third day when late, for a month', () => {
  const on = (today, last, task = open) => reminderFor(task, request, today, last);
  assert.equal(on('2027-01-01'), null); // 9 days left
  const seven = on('2027-01-03');
  assert.equal(seven.stage, 'before-7');
  assert.match(seven.text, /is due in 7 days \(2027-01-10\)\. Mill B has not answered yet/);
  assert.equal(on('2027-01-04', 'before-7'), null); // same stage: not again
  assert.equal(on('2027-01-07', 'before-7').stage, 'before-3');
  assert.match(on('2027-01-09', 'before-3').text, /is due tomorrow/);
  assert.match(on('2027-01-10', 'before-1').text, /is due today/);
  assert.equal(on('2027-01-11', 'before-0'), null);
  assert.match(on('2027-01-13', 'before-0').text, /was due 3 days ago/);
  assert.equal(on('2027-01-14', 'late-1'), null);
  assert.equal(on('2027-02-20', 'late-9'), null); // more than a month late: stop
  assert.match(on('2027-01-07', undefined, { status: 'open', kind: 'fuel' }).text, /These figures are still needed/);
  assert.equal(on('2027-01-07', undefined, { ...open, status: 'accepted' }), null);
});

test('a day the run missed is caught up, not lost', () => {
  // The run did not happen on the day with 3 days left. The next day it still sends the 3-day reminder.
  const late = reminderFor(open, request, '2027-01-08', 'before-7');
  assert.equal(late.stage, 'before-3');
  assert.match(late.text, /in 2 days/);
});

test('an answer that waits for a check is flagged every second day, per answer', () => {
  const waiting = { status: 'submitted', kind: 'supplier', supplierName: 'Mill A', data: { submittedAt: '2027-01-02T09:00:00Z' } };
  assert.equal(reminderFor(waiting, request, '2027-01-03'), null);
  const first = reminderFor(waiting, request, '2027-01-04');
  assert.match(first.text, /Mill A's answer has been waiting for a check for 2 days/);
  assert.equal(reminderFor(waiting, request, '2027-01-05', first.stage), null);
  assert.notEqual(reminderFor(waiting, request, '2027-01-06', first.stage), null);
});

test('a run comments on the right Jira tasks once, and not again the same day', async () => {
  const w = context();
  await saveSettings(w.ctx, { companyName: 'Shree Fasteners', country: 'India', projectKey: 'CD', year: 2026 });
  const api = buildResolvers({ store: w.ctx.store, jira: w.ctx.jira, formUrl: w.ctx.formUrl, now: w.ctx.now });
  await api.loadSample(); // loaded on 2026-12-21: Nordbolt due in 10 days, Baltic in 4
  w.clock.now = new Date('2026-12-24T03:00:00Z'); // Nordbolt 7 days left, Baltic 1 day left
  const before = w.fake.state.comments.length;
  const first = await runReminders(w.ctx);
  // Nordbolt: Mill B still open (1), Mill A's answer waiting for 3 days (1). Baltic: fuel, production, Mill B (3).
  assert.deepEqual(first.value, { requests: 2, tasks: 7, reminded: 5, failed: 0 });
  const texts = w.fake.state.comments.slice(before).map((c) => adfText(c.body));
  assert.equal(texts.filter((t) => /Baltic Fixings AB \(sample\) is due tomorrow/.test(t)).length, 3);
  assert.equal(texts.filter((t) => /carbon number for Nordbolt GmbH \(sample\) is due in 7 days/.test(t)).length, 1);
  const again = await runReminders(w.ctx);
  assert.equal(again.value.reminded, 0);
  // The reminder keeps its marks in its own keys and never rewrites a task.
  assert.equal((await w.ctx.store.list('reminded:')).length, 5);
  for (const row of await w.ctx.store.list('task:')) assert.equal(row.value.lastReminderOn, undefined);
});

test('a run on an app that is not set up does nothing', async () => {
  const w = context();
  assert.deepEqual((await runReminders(w.ctx)).value, { requests: 0, tasks: 0, reminded: 0, failed: 0 });
});
