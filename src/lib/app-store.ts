import { cacheLife } from "next/cache";

/** Aplicația de iPhone în App Store Connect. Adresa merge abia după ce Apple o publică. */
const APP_ID = "6850365243";
const ADRESA = `https://apps.apple.com/app/id${APP_ID}`;

/**
 * Adresa din App Store, sau null cât aplicația nu e publicată. Întrebăm lista publică a App Store, așa că
 * butonul de pe site trece singur din „În curând” în „Descarcă” când apare aplicația.
 */
export async function appStore(): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  for (const tara of ["ro", "us"]) {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${APP_ID}&country=${tara}`, { signal: AbortSignal.timeout(4000) })
      .then((x) => (x.ok ? x.json() : null))
      .catch(() => null);
    if (r?.resultCount > 0) return ADRESA;
  }
  return null;
}
