import "server-only";
import { cacheLife } from "next/cache";
import { d1On, q } from "./d1";

/** Aplicația de iPhone în App Store Connect. Adresa merge abia după ce Apple o publică. */
const APP_ID = "6850365243";
const ADRESA = `https://apps.apple.com/app/id${APP_ID}`;
/** Cât ținem minte „încă nu e publicată” înainte să întrebăm iar. */
const PAUZA = 5 * 60_000;

type Stare = { publicata: boolean; la: number };
let stiut: Stare = { publicata: false, la: 0 };

/** Lista publică a App Store: publicată (true), nepublicată (false) sau n-am putut afla (null). */
async function intreaba(): Promise<boolean | null> {
  const r = await Promise.all(
    ["ro", "us"].map((tara) =>
      fetch(`https://itunes.apple.com/lookup?id=${APP_ID}&country=${tara}`, { cache: "no-store", signal: AbortSignal.timeout(3000) })
        .then((x) => (x.ok ? x.json() : null))
        .then((d) => (typeof d?.resultCount === "number" ? d.resultCount > 0 : null))
        .catch(() => null),
    ),
  );
  return r.includes(true) ? true : r.includes(null) ? null : false;
}

/** Versiunea care se poate lua acum din App Store (ex. „1.3.8”); null dacă nu e publicată sau n-am putut afla. */
export async function versiuneAppStore(): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  const d = await fetch(`https://itunes.apple.com/lookup?id=${APP_ID}&country=ro`, { signal: AbortSignal.timeout(3000) })
    .then((x) => (x.ok ? x.json() : null))
    .catch(() => null);
  const v = d?.results?.[0]?.version;
  return typeof v === "string" ? v : null;
}

/**
 * Adresa din App Store, sau null cât aplicația nu e publicată: butonul de pe site trece singur din „În curând” în
 * „Descarcă”. O dată găsită, rămâne ținută minte (baza de date), așa că o eroare la Apple nu o mai ascunde.
 */
export async function appStore(): Promise<string | null> {
  if (stiut.publicata) return ADRESA;
  const acum = Date.now();
  if (acum - stiut.la < 60_000) return null;
  if (d1On()) {
    const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = 'eu' AND key = 'app-store'").catch(() => []);
    try {
      const s = r ? (JSON.parse(r.value) as Stare) : null;
      if (s?.publicata) return (stiut = s), ADRESA;
      if (s && acum - s.la < PAUZA) return (stiut = { publicata: false, la: acum }), null;
    } catch {}
  }
  const publicata = (await intreaba()) === true;
  stiut = { publicata, la: acum };
  if (d1On())
    await q("INSERT INTO settings (account, key, value) VALUES ('eu', 'app-store', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value WHERE json_extract(settings.value, '$.publicata') IS NOT 1", [JSON.stringify(stiut)]).catch(() => {});
  return publicata ? ADRESA : null;
}
