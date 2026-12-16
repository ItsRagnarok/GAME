import { NextResponse, type NextRequest } from "next/server";
import { fulgerAllowed, fulgerGate, passwordOk } from "@/lib/auth";

const isFulgerPath = (p: string) => p === "/fulger" || p.startsWith("/fulger/") || p.startsWith("/api/fulger") || p.startsWith("/api/auth/");

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Conturile și plata își verifică singure sesiunea.
  if (path.startsWith("/api/cont/") || path.startsWith("/api/plata/")) return NextResponse.next();

  // Pe subdomeniul lui Fulger (fulger.*) există doar Fulger, cu adrese curate:
  // /login = intrarea, /chat = chatul, /setari, /personalizare, /chogni, /conexiuni, /nucleu = panourile peste chat. „/” duce unde trebuie.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase();
  // Adresa lui Fulger: fulger.app, fulger.app sau www.fulger.app.
  if (host.replace(/^www\./, "").startsWith("fulger.")) {
    const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
    // Adresa veche (fulger.electrofield.ro): oamenii din browser merg pe www.fulger.app. Rămân aici doar
    // cererile automate (/api: QStash, Google) și aplicațiile de telefon vechi, până se actualizează.
    if (host === "fulger.electrofield.ro" && !path.startsWith("/api/") && !/FulgerApp\//.test(request.headers.get("user-agent") ?? ""))
      return NextResponse.redirect(new URL(path + request.nextUrl.search, "https://www.fulger.app"), 308);
    const go = (to: string, keepQuery = true) =>
      NextResponse.redirect(new URL(to + (keepQuery ? request.nextUrl.search : ""), `${proto}://${host}`), 308);
    const serve = (to: string) => {
      const url = request.nextUrl.clone();
      url.pathname = to;
      return NextResponse.rewrite(url);
    };
    const to = (p: string) => NextResponse.redirect(new URL(p, `${proto}://${host}`));
    // „/” e pagina de prezentare; aplicația de telefon (deja intrată) merge direct la chat.
    if (path === "/") {
      // Aplicația de telefon nu arată prezentarea: intră direct în chat sau la logare.
      if (/FulgerApp\//.test(request.headers.get("user-agent") ?? "")) return to((await fulgerAllowed(request)) ? "/chat" : "/login");
      return serve("/prezentare.html");
    }
    if (path === "/login") {
      const gate = await fulgerGate(request);
      if (gate === "ok") return to("/chat");
      if (gate === "plata") return to("/plata");
      return serve("/fulger/intra");
    }
    if (path === "/plata") {
      const gate = await fulgerGate(request);
      // „?alege=1”: din Setări, cine are doar acces cadou își poate alege abonamentul oricând.
      if (gate === "ok" && !request.nextUrl.searchParams.has("alege")) return to("/chat");
      if (gate === "login") return to("/login");
      return serve("/fulger/plata");
    }
    // Paginile legale, publice (le cere și Google pentru intrarea cu Google).
    if (path === "/termeni") return serve("/termeni.html");
    if (path === "/confidentialitate") return serve("/confidentialitate.html");
    // Descărcarea aplicației, de pe adresa noastră (fără GitHub la vedere).
    if (path === "/descarca/android" || path === "/descarca") return serve("/api/fulger/descarca/android");
    if (path === "/admin") {
      const gate = await fulgerGate(request);
      if (gate === "login") return to("/login");
      return serve("/fulger/admin");
    }
    if (path === "/fulger/admin") return go("/admin");
    if (path === "/intra" || path === "/fulger/intra") return go("/login");
    if (path === "/fulger/plata") return go("/plata");
    if (path === "/fulger" || path === "/fulger/") return go("/chat");
    if (path === "/chat" || path === "/setari" || path === "/personalizare" || path === "/chogni" || path === "/conexiuni" || path === "/nucleu") {
      const gate = await fulgerGate(request);
      if (gate === "login") return to("/login");
      // Are cont, dar luna plătită a trecut (sau n-a plătit): verificăm din nou la Stripe.
      if (gate === "plata") return to("/api/plata/verifica");
      return serve("/fulger");
    }
    if (!isFulgerPath(path)) return go("/", false);
  }

  // Chatul public al agenților Atelier (/a/...) e deschis.
  if (path.startsWith("/a/")) return NextResponse.next();

  // Fulger (și API-ul lui) folosește contul Google sau codul de acces, ținute minte într-un cookie.
  if (path === "/fulger/intra" || path === "/fulger/plata" || path === "/api/fulger/intra" || path.startsWith("/api/auth/")) return NextResponse.next();
  // Trezirile vin de la QStash, fără cookie; ruta își verifică singură semnătura.
  if (path === "/api/fulger/trezire" || path === "/api/fulger/chogni/trezire" || path === "/api/fulger/memento" || path === "/api/fulger/google/verifica" || path === "/api/fulger/google/callback" || path === "/api/fulger/apel/suna" || path === "/api/fulger/apel/test" || path === "/api/fulger/versiune" || path.startsWith("/api/fulger/descarca/")) return NextResponse.next();
  if (isFulgerPath(path)) {
    const gate = await fulgerGate(request);
    if (gate === "ok") return NextResponse.next();
    if (path.startsWith("/api/")) return new NextResponse(gate === "plata" ? "Plata nu e făcută" : "Neautorizat", { status: gate === "plata" ? 402 : 401 });
    return NextResponse.redirect(new URL(gate === "plata" ? "/fulger/plata" : "/fulger/intra", request.url));
  }

  if (passwordOk(request.headers.get("authorization"))) return NextResponse.next();
  return new NextResponse("Autentificare necesară", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Atelier", charset="UTF-8"' },
  });
}

// Iconițele aplicației nu cer parolă.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|prezentare.html|termeni.html|confidentialitate.html|fulger-banner.png|manifest.webmanifest|sw.js|fulger.svg|fulger-192.png|fulger-512.png|fulger-maskable.png|fulger/icon|fulger/apple-icon).*)"],
};
