// Formatare în limba română, mereu în fusul orar al României.
import type {
  Channel,
  DraftStatus,
  Invoice,
  JobCategory,
  JobStatus,
} from "./types";

export const TIME_ZONE = "Europe/Bucharest";

const dateFmt = new Intl.DateTimeFormat("ro-RO", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
});
const dateTimeFmt = new Intl.DateTimeFormat("ro-RO", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("ro-RO", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const longDateFmt = new Intl.DateTimeFormat("ro-RO", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const ronFmt = new Intl.NumberFormat("ro-RO", {
  style: "currency",
  currency: "RON",
  maximumFractionDigits: 0,
});

export const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
export const fmtDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtLongDate = (d: Date) => longDateFmt.format(d);
export const fmtRon = (n: number) => ronFmt.format(n);

/** Ziua calendaristică (AAAA-LL-ZZ) a unui moment, în România. */
export const dayKey = (d: Date | string) =>
  dayKeyFmt.format(typeof d === "string" ? new Date(d) : d);

/** „1 zi”, „5 zile”, „20 de zile”: acordul numeralului în română. */
export function count(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  const r = n % 100;
  return n !== 0 && (r === 0 || r >= 20) ? `${n} de ${many}` : `${n} ${many}`;
}

export function relativeTime(iso: string, now = new Date()): string {
  const diffMin = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return "acum";
  if (diffMin < 60) return `acum ${diffMin} min`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return h === 1 ? "acum o oră" : `acum ${count(h, "oră", "ore")}`;
  const d = Math.round(h / 24);
  return d === 1 ? "ieri" : `acum ${count(d, "zi", "zile")}`;
}

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  cerere_noua: "Cerere nouă",
  programata: "Programată",
  in_lucru: "În lucru",
  finalizata: "Finalizată",
  anulata: "Anulată",
};

export const JOB_CATEGORY_LABEL: Record<JobCategory, string> = {
  electrica: "Electrică",
  sanitara: "Sanitară",
  termica: "Termică",
  mentenanta: "Mentenanță",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  email: "Email",
};

export const DRAFT_STATUS_LABEL: Record<DraftStatus, string> = {
  in_asteptare: "Așteaptă aprobarea",
  aprobata: "Aprobat",
  respinsa: "Respins",
};

export type InvoiceState = "platita" | "restanta" | "neplatita";

export function invoiceState(inv: Invoice, now = new Date()): InvoiceState {
  if (inv.paid_at) return "platita";
  return dayKey(inv.due_at) < dayKey(now) ? "restanta" : "neplatita";
}

export const INVOICE_STATE_LABEL: Record<InvoiceState, string> = {
  platita: "Plătită",
  restanta: "Restantă",
  neplatita: "Neplătită",
};

export function daysOverdue(inv: Invoice, now = new Date()): number {
  const ms = new Date(dayKey(now)).getTime() - new Date(dayKey(inv.due_at)).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}
