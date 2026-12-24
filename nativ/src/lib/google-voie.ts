// Google se deschide în browserul din aplicație; întrebăm serverul cum s-a terminat și îl închidem singuri.
import * as WebBrowser from "expo-web-browser";
import { AppState, Platform } from "react-native";
import { googleGata, linkGoogle, type FelGoogle } from "./cont";
import { C } from "./theme";

/** Deschide Google și așteaptă să termine omul. r: cum s-a terminat (gmail, trimite, faratrimis, calendar, nebifat, faragmail, plin, anulat, eroare).
 *  null = ecranul care a cerut nu mai e („viu” întoarce false), deci n-are cine să afle. */
export async function laGoogle(fel: FelGoogle, email: string | undefined, culoare: string, viu: () => boolean): Promise<{ r: string; email?: string } | null> {
  const l = await linkGoogle(fel, email);
  if (!viu()) return null;
  if (!l) return { r: "eroare" };
  return laLegare(l, googleGata, culoare, viu);
}

/** Deschide pagina de legare a unui cont și întreabă serverul din când în când dacă s-a terminat (și la Instagram, vezi insta.ts). */
export async function laLegare(l: { url: string; n: string }, gata: (n: string) => Promise<{ r?: string; email?: string }>, culoare: string, viu: () => boolean): Promise<{ r: string; email?: string } | null> {
  let inchis = false;
  // Pe Android răspunde pe loc („opened”): browserul s-a închis abia când omul se întoarce în aplicație. createTask: false = stă peste aplicație, nu rămâne deschis separat.
  let intors: { remove: () => void } | undefined;
  void WebBrowser.openBrowserAsync(l.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET, controlsColor: culoare, toolbarColor: C.bg, dismissButtonStyle: "cancel", createTask: false })
    .then((x) => {
      if (x.type !== WebBrowser.WebBrowserResultType.OPENED) return void (inchis = true);
      intors = AppState.addEventListener("change", (s) => s === "active" && (inchis = true));
    })
    .catch(() => (inchis = true));
  // Până la 15 minute, cât e valabilă cererea. După ce închizi browserul mai întrebăm puțin (poate ai terminat chiar atunci).
  const pana = Date.now() + 15 * 60_000;
  let g: { r?: string; email?: string } = {};
  let dupa = 0;
  while (viu() && Date.now() < pana && !(inchis && ++dupa > 3)) {
    await new Promise((ok) => setTimeout(ok, inchis ? 600 : 1500));
    g = await gata(l.n);
    if (g.r) break;
  }
  intors?.remove();
  if (!inchis && Platform.OS === "ios") void WebBrowser.dismissBrowser();
  return viu() ? { r: g.r ?? "anulat", email: g.email } : null;
}
