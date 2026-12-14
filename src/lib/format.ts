// Formatare în română, în fusul orar al României.
export const TIME_ZONE = "Europe/Bucharest";

const dateTimeFmt = new Intl.DateTimeFormat("ro-RO", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const longDateFmt = new Intl.DateTimeFormat("ro-RO", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const fmtDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
export const fmtLongDateTime = (d: Date) => longDateFmt.format(d);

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

/** Transformă un nume în adresă: „Recepția Salon Iris” → „receptia-salon-iris”. */
export function slugify(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "agent"
  );
}
