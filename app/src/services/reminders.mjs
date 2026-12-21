// A daily look at every open request. It leaves a short comment on Jira tasks that are still
// open as the due date comes close, and on supplier answers that wait for a check.
// Jira then notifies the people watching the task in the usual way; the app sends nothing itself.

import { ok } from '../engine/result.mjs';
import { doc, p } from '../jira/adf.mjs';
import { getSettings } from './settings.mjs';

export const REMIND_DAYS_BEFORE = [7, 3, 1, 0];
export const LATE_EVERY_DAYS = 3;
export const WAITING_AFTER_DAYS = 2;
export const MAX_COMMENTS_PER_RUN = 40;

const dayNumber = (iso) => Math.floor(new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).getTime() / 86400000);

export function reminderFor(task, request, today, lastRemindedOn) {
  const todayNumber = dayNumber(today);
  if (lastRemindedOn === today) return null;
  const daysLeft = dayNumber(request.dueDate) - todayNumber;
  const due = daysLeft > 1 ? `in ${daysLeft} days` : daysLeft === 1 ? 'tomorrow' : daysLeft === 0 ? 'today' : `${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`;

  if (task.status === 'open') {
    const dueSoon = REMIND_DAYS_BEFORE.includes(daysLeft);
    const late = daysLeft < 0 && -daysLeft % LATE_EVERY_DAYS === 0;
    if (!dueSoon && !late) return null;
    const what = task.kind === 'supplier' ? `${task.supplierName} has not answered yet. Send them their private link again from Carbon Desk, or call them.` : 'These figures are still needed. Enter them in Carbon Desk.';
    return `Reminder from Carbon Desk: the carbon number for ${request.buyerName} ${daysLeft >= 0 ? 'is due' : 'was due'} ${due} (${request.dueDate}). ${what} Until then the EU default value applies and the buyer pays more.`;
  }
  if (task.status === 'submitted' && task.data?.submittedAt) {
    const waiting = todayNumber - dayNumber(task.data.submittedAt);
    if (waiting >= WAITING_AFTER_DAYS && waiting % WAITING_AFTER_DAYS === 0) {
      return `Reminder from Carbon Desk: ${task.supplierName}'s answer has been waiting for a check for ${waiting} days. Accept or return it in Carbon Desk; the request for ${request.buyerName} is due ${due}.`;
    }
  }
  return null;
}

// ctx: { store, jira (acting as the app), now }
export async function runReminders(ctx) {
  const settings = await getSettings(ctx.store);
  const summary = { requests: 0, tasks: 0, reminded: 0, failed: 0 };
  if (!settings) return ok(summary);
  const today = ctx.now().toISOString().slice(0, 10);

  for (const row of await ctx.store.list('request:')) {
    const request = row.value;
    summary.requests += 1;
    for (const taskRow of await ctx.store.list(`task:${request.id}:`)) {
      const task = taskRow.value;
      summary.tasks += 1;
      if (!task.issueKey || summary.reminded >= MAX_COMMENTS_PER_RUN) continue;
      // The mark lives in its own key, so this run never writes a task record and cannot undo
      // an answer or an acceptance that arrives while it is running.
      const markKey = `reminded:${request.id}:${task.id}`;
      const text = reminderFor(task, request, today, await ctx.store.get(markKey));
      if (!text) continue;
      const sent = await ctx.jira.comment(task.issueKey, doc(p(text)));
      if (sent.ok) {
        summary.reminded += 1;
        await ctx.store.set(markKey, today);
      } else {
        summary.failed += 1;
      }
    }
  }
  return ok(summary);
}
