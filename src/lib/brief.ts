// Raportul zilnic: ce s-a schimbat, ce e azi, ce e restant, ce așteaptă aprobarea.
import { dayKey, daysOverdue, invoiceState } from "./format";
import type { Client, Invoice, Job, Snapshot } from "./types";

export interface Brief {
  today: Job[];
  tomorrow: Job[];
  inProgress: Job[];
  newRequests: Job[];
  overdue: (Invoice & { days: number })[];
  overdueTotal: number;
  pendingDrafts: Snapshot["drafts"];
  recent: Snapshot["activity"];
  clientsById: Map<string, Client>;
}

const byTime = (a: Job, b: Job) =>
  (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? "");

export function buildBrief(s: Snapshot, now = new Date()): Brief {
  const todayKey = dayKey(now);
  const tomorrowKey = dayKey(new Date(now.getTime() + 86_400_000));
  const active = (j: Job) => j.status === "programata" || j.status === "in_lucru";

  const overdue = s.invoices
    .filter((i) => invoiceState(i, now) === "restanta")
    .map((i) => ({ ...i, days: daysOverdue(i, now) }))
    .sort((a, b) => b.days - a.days);

  return {
    today: s.jobs
      .filter((j) => active(j) && j.scheduled_at && dayKey(j.scheduled_at) === todayKey)
      .sort(byTime),
    tomorrow: s.jobs
      .filter((j) => active(j) && j.scheduled_at && dayKey(j.scheduled_at) === tomorrowKey)
      .sort(byTime),
    inProgress: s.jobs.filter((j) => j.status === "in_lucru"),
    newRequests: s.jobs
      .filter((j) => j.status === "cerere_noua")
      .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    overdue,
    overdueTotal: overdue.reduce((sum, i) => sum + i.amount_ron, 0),
    pendingDrafts: s.drafts.filter((d) => d.status === "in_asteptare"),
    recent: s.activity
      .filter((a) => now.getTime() - new Date(a.created_at).getTime() < 36 * 3_600_000)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    clientsById: new Map(s.clients.map((c) => [c.id, c])),
  };
}
