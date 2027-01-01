import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { fulgerAllowed, fulgerGate, passwordOk } from "@/lib/auth";
import { BLOG_SLUGS } from "@/lib/blog-adrese";
import { noteazaRobot, pagina, roboticUa } from "@/lib/vizite";

const isFulgerPath = (p: string) => p === "/fulger" || p.startsWith("/fulger/") || p.startsWith("/api/fulger") || p.startsWith("/api/auth/");

const LIMBA = "fulger-limba";

/**
 * „/” arată prezentarea în limba omului: alegerea lui (butonul RO / EN) are întâietate,
 * apoi țara (România și Moldova: română), apoi limba browserului. Roboții de căutare primesc
 * mereu româna la „/”; engleza o găsesc la /en.
 */
function limbaPrezentare(request: NextRequest, serve: (to: string) => NextResponse) {
  const ales = request.nextUrl.searchParams.get("lb");
  if (ales === "ro" || ales === "en") {
    const res = serve(ales === "en" ? "/en.html" : "/prezentare.html");
    res.cookies.set(LIMBA, ales, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return res;
  }
  const cookie = request.cookies.get(LIMBA)?.value;
  if (cookie === "ro" || cookie === "en") return serve(cookie === "en" ? "/en.html" : "/prezentare.html");
  return serve(limbaGhicita(request) === "en" ? "/en.html" : "/prezentare.html");
}

/** Limba ghicită (fără alegerea omului): roboții și România/Moldova în română, altfel după țară sau browser. */
function limbaGhicita(request: NextRequest): "ro" | "en" {
  const ua = request.headers.get("user-agent") ?? "";
  if (/bot|crawl|spider|slurp|facebookexternalhit|preview/i.test(ua)) return "ro";
  const tara = (request.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
  if (tara === "RO" || tara === "MD") return "ro";
  const limbi = (request.headers.get("accept-language") ?? "").toLowerCase();
  if (!limbi || /(^|,)\s*ro\b/.test(limbi)) return "ro";
  return "en";
}

/** Toate cererile trec pe aici; cine n-are încă limba aleasă primește cookie-ul ghicit (după țară), ca aplicația să știe limba. */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const res = await rute(request);
  const p = request.nextUrl.pathname;
  // Roboții care deschid paginile publice se numără separat, după ce a plecat răspunsul (admin, la Vizite).
  const ua = request.headers.get("user-agent") ?? "";
  if (process.env.VERCEL_ENV === "production" && roboticUa(ua) && pagina(p)) event.waitUntil(noteazaRobot(ua));
  if (res && !p.startsWith("/api/") && !request.cookies.get(LIMBA) && !res.cookies.get(LIMBA) && !/bot|crawl|spider|slurp|preview/i.test(request.headers.get("user-agent") ?? "")) {
    res.cookies.set(LIMBA, limbaGhicita(request), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return res;
}

async function rute(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Conturile și plata își verifică singure sesiunea.
  if (path.startsWith("/api/cont/") || path.startsWith("/api/plata/")) return NextResponse.next();
  // Numărarea vizitelor: scriptul și semnul lui sunt publice.
  if (path === "/v.js" || path === "/api/vizita") return NextResponse.next();

  // Pe subdomeniul lui Fulger (fulger.*) există doar Fulger, cu adrese curate:
  // /login = intrarea, /chat = chatul, /setari, /personalizare, /chogni, /conexiuni, /nucleu, /consum = panourile peste chat. „/” duce unde trebuie.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase();
  // Adresa lui Fulger: fulger.app, fulger.app sau www.fulger.app.
  if (host.replace(/^www\./, "").startsWith("fulger.")) {
    const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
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
      return limbaPrezentare(request, serve);
    }
    // Prezentarea în engleză; cine intră aici o vrea în engleză și data viitoare.
    if (path === "/en") {
      const res = serve("/en.html");
      res.cookies.set(LIMBA, "en", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
      return res;
    }
    // Linkul de invitație: ține minte codul (30 de zile) și duce la „Cont nou”.
    if (/^\/i\/[a-z0-9]{6,12}$/.test(path)) {
      const res = to("/login?cont=nou&inv=1");
      res.cookies.set("fulger_inv", path.slice(3), { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", httpOnly: true });
      return res;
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
    if (path === "/suport") return serve("/suport.html");
    // Retragerea din contract fără cont: legea cere să fie la îndemână tot timpul (în Setări e doar pentru cine e intrat).
    if (path === "/retragere") return serve("/retragere.html");
    // Blogul: pagini gata făcute în public/blog (scripts/blog.mjs), cu adrese curate.
    if (path === "/blog") return serve("/blog/index.html");
    if (path === "/blog/" || path === "/blog/index.html") return go("/blog", false);
    if (path.startsWith("/blog/")) {
      const slug = path.slice(6).replace(/\.html$/, "");
      if (BLOG_SLUGS.includes(slug)) return path.endsWith(".html") ? go(`/blog/${slug}`, false) : serve(`/blog/${slug}.html`);
      if (/^(stil|viu)\.[0-9a-f]{8}\.(css|js)$/.test(slug) || /^img\/[a-z0-9-]+\.jpg$/.test(slug) || slug === "rss.xml") return NextResponse.next();
      return go("/blog", false);
    }
    // Descărcarea aplicației, de pe adresa noastră (fără GitHub la vedere).
    if (path === "/descarca/android" || path === "/descarca") return serve("/api/fulger/descarca/android");
    // iPhone: App Store; cât nu e publicată, ghidul de pus pe ecran din Safari.
    if (path === "/iphone") return serve("/iphone.html");
    if (path === "/en/iphone") return serve("/iphone-en.html");
    if (path === "/descarca/iphone") return serve("/api/fulger/descarca/iphone");
    if (path === "/admin") {
      const gate = await fulgerGate(request);
      if (gate === "login") return to("/login");
      return serve("/fulger/admin");
    }
    if (path === "/fulger/admin") return go("/admin");
    if (path === "/intra" || path === "/fulger/intra") return go("/login");
    if (path === "/fulger/plata") return go("/plata");
    if (path === "/fulger" || path === "/fulger/") return go("/chat");
    if (path === "/chat" || path === "/setari" || path === "/personalizare" || path === "/chogni" || path === "/conexiuni" || path === "/nucleu" || path === "/consum") {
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
  if (path === "/api/fulger/trezire" || path === "/api/fulger/chogni/trezire" || path === "/api/fulger/memento" || path === "/api/fulger/postari/pleaca" || path === "/api/fulger/postari/clip" || path === "/api/fulger/instagram/callback" || path === "/api/fulger/instagram/sterge" || path === "/api/fulger/google/verifica" || path === "/api/fulger/cald" || path === "/api/fulger/google/callback" || path === "/api/fulger/apel/suna" || path === "/api/fulger/apel/test" || path === "/api/fulger/versiune" || path.startsWith("/api/fulger/descarca/")) return NextResponse.next();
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|llms.txt|6e49ad01d060460d93fbbb5b107837a0.txt|prezentare.html|termeni.html|confidentialitate.html|suport.html|avertizare.html|retragere.html|iphone.html|iphone-en.html|ghid-iphone/|en.html|vibratii.html|fulger-banner.png|manifest.webmanifest|sw.js|fulger.svg|fulger-192.png|fulger-512.png|fulger-maskable.png|fulger/icon|fulger/apple-icon).*)"],
};
