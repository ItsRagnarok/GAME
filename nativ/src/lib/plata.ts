// Abonamentele din App Store (doar pe iPhone): Fulger și Fulger Pro, lunar.
// Apple face plata; serverul nostru verifică tranzacția semnată și deschide contul (aceleași conturi ca pe site).
import { Platform } from "react-native";
import {
  deepLinkToSubscriptions,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  isUserCancelledError,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  type Purchase,
} from "expo-iap";
import { cere, tineSesiune } from "./api";

export const PRODUS = { fulger: "fulger_lunar", pro: "fulger_pro_lunar" } as const;
export type Pachet = keyof typeof PRODUS;
const SKUS: string[] = Object.values(PRODUS);

/** Prețurile din App Store, cât nu răspunde magazinul (Apple are doar prețuri care se termină în ,99). */
export const PRET_IMPLICIT: Record<Pachet, string> = { fulger: "99,99 lei", pro: "249,99 lei" };

export const arePlataApple = Platform.OS === "ios";

let conectat: Promise<boolean> | null = null;
function conecteaza(): Promise<boolean> {
  if (!arePlataApple) return Promise.resolve(false);
  conectat ??= initConnection()
    .then(() => true)
    .catch(() => {
      conectat = null;
      return false;
    });
  return conectat;
}

/** Prețurile reale din App Store (cu moneda țării). */
export async function preturi(): Promise<Record<Pachet, string>> {
  const p = { ...PRET_IMPLICIT };
  if (!(await conecteaza())) return p;
  try {
    const lista = (await fetchProducts({ skus: SKUS, type: "subs" })) ?? [];
    for (const x of lista as { id?: string; displayPrice?: string }[]) {
      if (x.id === PRODUS.pro && x.displayPrice) p.pro = x.displayPrice;
      if (x.id === PRODUS.fulger && x.displayPrice) p.fulger = x.displayPrice;
    }
  } catch {
    /* rămân prețurile știute */
  }
  return p;
}

export type Rezultat = { ok: true; pro: boolean } | { ok: false; error: string } | { ok: false; anulat: true };

/** Trimite tranzacția la server; dacă o primește, o închide la Apple. */
async function confirma(p: Purchase): Promise<Rezultat> {
  const jws = p.purchaseToken;
  if (!jws || !SKUS.includes(p.productId)) return { ok: false, error: "Nu am primit plata de la Apple." };
  try {
    const res = await cere("/api/plata/apple", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jws }) });
    const d = (await res.json().catch(() => ({}))) as { ok?: boolean; pro?: boolean; sesiune?: string; error?: string };
    if (!res.ok || !d.ok) return { ok: false, error: d.error || "Nu am putut verifica plata. Mai încearcă." };
    if (d.sesiune) await tineSesiune(d.sesiune);
    await finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
    return { ok: true, pro: !!d.pro };
  } catch {
    // Fără internet: tranzacția rămâne deschisă la Apple și o trimitem data viitoare.
    return { ok: false, error: "Nu mă pot conecta. Plata e la Apple; o confirm când revine internetul." };
  }
}

/** Cumpără un abonament. Așteaptă până răspunde Apple (sau omul renunță). */
export async function cumpara(pachet: Pachet): Promise<Rezultat> {
  if (!(await conecteaza())) return { ok: false, error: "Nu mă pot conecta la App Store acum." };
  const sku = PRODUS[pachet];
  return new Promise<Rezultat>((gata) => {
    let terminat = false;
    const fin = (r: Rezultat) => {
      if (terminat) return;
      terminat = true;
      a.remove();
      b.remove();
      gata(r);
    };
    const a = purchaseUpdatedListener((p) => {
      if (p.productId === sku) void confirma(p).then(fin);
    });
    const b = purchaseErrorListener((e) => fin(isUserCancelledError(e) ? { ok: false, anulat: true } : { ok: false, error: "Plata nu a mers. Mai încearcă." }));
    requestPurchase({ request: { apple: { sku } }, type: "subs" }).catch((e: unknown) =>
      fin(isUserCancelledError(e as never) ? { ok: false, anulat: true } : { ok: false, error: "Plata nu a mers. Mai încearcă." }),
    );
  });
}

/** „Restaurează cumpărăturile” n-a găsit nimic (nu e o eroare: contul Apple chiar n-are abonament). */
export const NIMIC_GASIT = "Nu am găsit niciun abonament pe acest cont Apple.";

/** „Restaurează cumpărăturile”: abonamentul cumpărat cu acest cont Apple, trimis din nou la server. */
export async function restaureaza(): Promise<Rezultat> {
  if (!(await conecteaza())) return { ok: false, error: "Nu mă pot conecta la App Store acum." };
  try {
    const toate = ((await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })) ?? []).filter((p) => SKUS.includes(p.productId));
    if (!toate.length) return { ok: false, error: NIMIC_GASIT };
    // Pro întâi, dacă îl are.
    toate.sort((x, y) => Number(y.productId === PRODUS.pro) - Number(x.productId === PRODUS.pro));
    return await confirma(toate[0]);
  } catch {
    return { ok: false, error: "Nu am putut verifica la App Store. Mai încearcă." };
  }
}

/** La pornire (iPhone): tranzacții rămase neconfirmate și reînnoiri, trimise în liniște la server. */
export async function sincronizeaza() {
  if (!(await conecteaza())) return;
  try {
    const toate = ((await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true })) ?? []).filter((p) => SKUS.includes(p.productId));
    for (const p of toate) await confirma(p);
  } catch {
    /* data viitoare */
  }
}

/** Pagina de abonamente a iPhone-ului (schimbi între Fulger și Pro sau îl oprești). */
export const gestioneaza = () => deepLinkToSubscriptions({}).catch(() => {});
