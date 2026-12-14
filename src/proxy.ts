import { NextResponse, type NextRequest } from "next/server";
import { fulgerAllowed, passwordOk } from "@/lib/auth";

const isFulgerPath = (p: string) => p === "/fulger" || p.startsWith("/fulger/") || p.startsWith("/api/fulger") || p.startsWith("/api/auth/");

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Pe subdomeniul lui Fulger (fulger.*) există doar Fulger, cu adrese curate:
  // „/” e chatul, „/intra” e intrarea. Vechile „/fulger…” duc tot aici.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase();
  if (host.startsWith("fulger.")) {
    const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
    const go = (to: string) => NextResponse.redirect(new URL(to + request.nextUrl.search, `${proto}://${host}`), 308);
    const serve = (to: string) => {
      const url = request.nextUrl.clone();
      url.pathname = to;
      return NextResponse.rewrite(url);
    };
    if (path === "/fulger" || path === "/fulger/") return go("/");
    if (path === "/fulger/intra") return go("/intra");
    if (path === "/intra") return serve("/fulger/intra");
    if (path === "/") return (await fulgerAllowed(request)) ? serve("/fulger") : NextResponse.redirect(new URL("/intra", `${proto}://${host}`));
    if (!isFulgerPath(path)) return NextResponse.redirect(new URL("/", `${proto}://${host}`));
  }

  // Chatul public al agenților Atelier (/a/...) e deschis.
  if (path.startsWith("/a/")) return NextResponse.next();

  // Fulger (și API-ul lui) folosește contul Google sau codul de acces, ținute minte într-un cookie.
  if (path === "/fulger/intra" || path === "/api/fulger/intra" || path.startsWith("/api/auth/")) return NextResponse.next();
  // Trezirile vin de la QStash, fără cookie; ruta își verifică singură semnătura.
  if (path === "/api/fulger/trezire") return NextResponse.next();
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
