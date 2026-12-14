import { NextResponse, type NextRequest } from "next/server";
import { fulgerAllowed, passwordOk } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Fulger (și API-ul lui) folosește contul Google sau codul de acces, ținute minte într-un cookie.
  if (path === "/fulger/intra" || path === "/api/fulger/intra" || path.startsWith("/api/auth/")) return NextResponse.next();
  if (path.startsWith("/fulger") || path.startsWith("/api/fulger")) {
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

// Chatul public (/a/...) și iconițele aplicației nu cer parolă.
export const config = {
  matcher: ["/((?!a/|_next/static|_next/image|favicon.ico|manifest.webmanifest|fulger.svg|fulger/icon|fulger/apple-icon).*)"],
};
