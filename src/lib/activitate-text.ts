// Textele din fișa clientului (admin), aceleași pe site și în aplicație. Ora României.
const TZ = "Europe/Bucharest";
const zi = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: TZ });
export const oraRo = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
export function durata(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 1) return "sub un minut";
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}
export function ziua(ms: number, acum: number): string {
  if (zi(ms) === zi(acum)) return "Azi";
  if (zi(ms) === zi(acum - 86_400_000)) return "Ieri";
  return new Date(ms).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" });
}
