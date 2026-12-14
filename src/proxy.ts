import { NextResponse, type NextRequest } from "next/server";
import { fulgerAllowed, passwordOk } from "@/lib/auth";

const isFulgerPath = (p: string) => p === "/fulger" || p.startsWith("/fulger/") || p.startsWith("/api/fulger") || p.startsWith("/api/auth/");

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Pe subdomeniul lui Fulger (fulger.*) există doar Fulger, cu adrese curate:
  // /login = intrarea, /chat = chatul, /setari, /personalizare, /conexiuni = panourile peste chat. „/” duce unde trebuie.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase();
  if (host.startsWith("fulger.")) {
    const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
    const go = (to: string, keepQuery = true) =>
      NextResponse.redirect(new URL(to + (keepQuery ? request.nextUrl.search : ""), `${proto}://${host}`), 308);
    const serve = (to: string) => {
      const url = request.nextUrl.clone();
      url.pathname = to;
      return NextResponse.rewrite(url);
    };
    if (path === "/login") return serve("/fulger/intra");
    if (path === "/intra" || path === "/fulger/intra") return go("/login");
    if (path === "/fulger" || path === "/fulger/") return go("/chat");
    if (path === "/" || path === "/chat" || path === "/setari" || path === "/personalizare" || path === "/conexiuni") {
      if (!(await fulgerAllowed(request))) return NextResponse.redirect(new URL("/login", `${proto}://${host}`));
      return path === "/" ? go("/chat") : serve("/fulger");
    }
    if (!isFulgerPath(path)) return go("/", false);
  }

  // Chatul public al agenților Atelier (/a/...) e deschis.
  if (path.startsWith("/a/")) return NextResponse.next();

  // Fulger (și API-ul lui) folosește contul Google sau codul de acces, ținute minte într-un cookie.
  if (path === "/fulger/intra" || path === "/api/fulger/intra" || path.startsWith("/api/auth/")) return NextResponse.next();
  // Trezirile vin de la QStash, fără cookie; ruta își verifică singură semnătura.
  if (path === "/api/fulger/trezire" || path === "/api/fulger/versiune") return NextResponse.next();
  if (isFulgerPath(path)) {
    if (await fulgerAllowed(request)) return NextResponse.next();
    if (path.startsWith("/api/")) return new NextResponse("Neautorizat", { status: 401 });
    return NextResponse.redirect(new URL("/fulger/intra", request.url));
  }

  if (passwordOk(request.headers.get("authorization"))) return NextResponse.next();
  return new NextResponse("Autentificare necesară", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Atelier", charset="UTF-8"' },
  });
}

// Iconițele aplicației nu cer parolă.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|fulger.svg|fulger-192.png|fulger-512.png|fulger-maskable.png|fulger/icon|fulger/apple-icon).*)"],
};
