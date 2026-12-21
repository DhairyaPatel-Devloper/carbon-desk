// A daily look at every open request. It leaves a short comment on Jira tasks that are still
// open as the due date comes close, and on supplier answers that wait for a check.
// Jira then notifies the people watching the task in the usual way; the app sends nothing itself.

import { ok } from '../engine/result.mjs';
import { doc, p } from '../jira/adf.mjs';
import { getSettings } from './settings.mjs';

export const REMIND_DAYS_BEFORE = [7, 3, 1, 0];
export const LATE_EVERY_DAYS = 3;
export const STOP_AFTER_DAYS_LATE = 30;
export const WAITING_AFTER_DAYS = 2;
export const MAX_COMMENTS_PER_RUN = 40;
const AT_ONCE = 5;

const dayNumber = (iso) => Math.floor(new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).getTime() / 86400000);

// Which reminder a task is due for today. Stages are "on or after", so a day the run missed is
// caught up the next day instead of being lost. Returns { stage, text } or null.
export function reminderFor(task, request, today, lastStage) {
  const todayNumber = dayNumber(today);
  const daysLeft = dayNumber(request.dueDate) - todayNumber;
  const due = daysLeft > 1 ? `in ${daysLeft} days` : daysLeft === 1 ? 'tomorrow' : daysLeft === 0 ? 'today' : `${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`;

  if (task.status === 'open') {
    if (daysLeft > REMIND_DAYS_BEFORE[0] || daysLeft < -STOP_AFTER_DAYS_LATE) return null;
    const stage = daysLeft >= 0 ? `before-${REMIND_DAYS_BEFORE.filter((d) => d >= daysLeft).at(-1)}` : Math.floor(-daysLeft / LATE_EVERY_DAYS) >= 1 ? `late-${Math.floor(-daysLeft / LATE_EVERY_DAYS)}` : null;
    if (!stage || stage === lastStage) return null;
    const what = task.kind === 'supplier' ? `${task.supplierName} has not answered yet. Send them their private link again from Carbon Desk, or call them.` : 'These figures are still needed. Enter them in Carbon Desk.';
    return { stage, text: `Reminder from Carbon Desk: the carbon number for ${request.buyerName} ${daysLeft >= 0 ? 'is due' : 'was due'} ${due} (${request.dueDate}). ${what} Until then the EU default value applies and the buyer pays more.` };
  }
  if (task.status === 'submitted' && task.data?.submittedAt) {
    const waiting = todayNumber - dayNumber(task.data.submittedAt);
    if (waiting < WAITING_AFTER_DAYS || waiting > STOP_AFTER_DAYS_LATE) return null;
    const stage = `waiting-${task.data.submittedAt}-${Math.floor(waiting / WAITING_AFTER_DAYS)}`;
    if (stage === lastStage) return null;
    return { stage, text: `Reminder from Carbon Desk: ${task.supplierName}'s answer has been waiting for a check for ${waiting} days. Accept or return it in Carbon Desk; the request for ${request.buyerName} is due ${due}.` };
  }
  return null;
}

// ctx: { store, jira (acting as the app), now }
export async function runReminders(ctx) {
  const settings = await getSettings(ctx.store);
  const summary = { requests: 0, tasks: 0, reminded: 0, failed: 0 };
  if (!settings) return ok(summary);
  const today = ctx.now().toISOString().slice(0, 10);

  // Read everything first (several requests at a time), then post the comments a few at a time.
  const requests = (await ctx.store.list('request:')).map((row) => row.value);
  summary.requests = requests.length;
  const due = [];
  for (let i = 0; i < requests.length; i += 10) {
    await Promise.all(
      requests.slice(i, i + 10).map(async (request) => {
        const [tasks, marks] = await Promise.all([ctx.store.list(`task:${request.id}:`), ctx.store.list(`reminded:${request.id}:`)]);
        const last = new Map(marks.map((row) => [row.key, row.value]));
        for (const row of tasks) {
          const task = row.value;
          summary.tasks += 1;
          if (!task.issueKey) continue;
          // The mark lives in its own key, so this run never writes a task record and cannot undo
          // an answer or an acceptance that arrives while it is running.
          const markKey = `reminded:${request.id}:${task.id}`;
          const reminder = reminderFor(task, request, today, last.get(markKey)?.stage);
          if (reminder) due.push({ issueKey: task.issueKey, markKey, ...reminder });
        }
      })
    );
  }
  const batch = due.slice(0, MAX_COMMENTS_PER_RUN);
  for (let i = 0; i < batch.length; i += AT_ONCE) {
    await Promise.all(
      batch.slice(i, i + AT_ONCE).map(async (item) => {
        const sent = await ctx.jira.comment(item.issueKey, doc(p(item.text)));
        if (sent.ok) {
          summary.reminded += 1;
          await ctx.store.set(item.markKey, { on: today, stage: item.stage });
        } else {
          summary.failed += 1;
        }
      })
    );
  }
  return ok(summary);
}
