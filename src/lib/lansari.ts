import { cacheLife } from "next/cache";

/**
 * Ultimele aplicații de telefon publicate pe GitHub (Releases), ca site-ul și aplicațiile
 * să știe când e una nouă. Fiecare build pune lângă aplicație un „versiune.json”; pentru
 * build-urile mai vechi citim titlul lansării („… v0.2.5 (#16)”).
 */
const REPO = "ItsRagnarok/GAME";
const TAGS = {
  android: "android-latest",
  ios: "ios-latest",
  nativAndroid: "nativ-android-latest",
  nativIos: "nativ-ios-latest",
} as const;

export type Lansare = { ver: string; build: number };
export type Lansari = Record<keyof typeof TAGS, Lansare | null>;

const valid = (x: unknown): x is Lansare =>
  !!x && typeof (x as Lansare).ver === "string" && Number.isFinite((x as Lansare).build);

async function one(tag: string): Promise<Lansare | null> {
  const asset = await fetch(`https://github.com/${REPO}/releases/download/${tag}/versiune.json`, { signal: AbortSignal.timeout(4000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (valid(asset)) return { ver: asset.ver, build: Number(asset.build) };
  const rel = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/${tag}`, {
    headers: { accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(4000),
  })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  const m = typeof rel?.name === "string" ? rel.name.match(/v([\d.]+) \(#(\d+)\)/) : null;
  return m ? { ver: m[1], build: Number(m[2]) } : null;
}

export async function lansari(): Promise<Lansari> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  const keys = Object.keys(TAGS) as (keyof typeof TAGS)[];
  const found = await Promise.all(keys.map((k) => one(TAGS[k])));
  return Object.fromEntries(keys.map((k, i) => [k, found[i]])) as Lansari;
}

export const DOWNLOAD = {
  android: `https://github.com/${REPO}/releases/download/android-latest/Fulger.apk`,
  ios: `https://github.com/${REPO}/releases/download/ios-latest/Fulger.ipa`,
  nativAndroid: `https://github.com/${REPO}/releases/download/nativ-android-latest/Fulger.apk`,
  nativIos: `https://github.com/${REPO}/releases/download/nativ-ios-latest/Fulger.ipa`,
};
