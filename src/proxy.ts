import { NextResponse, type NextRequest } from "next/server";

// Protecție simplă pentru prototip: dacă APP_PASSWORD e setat, aplicația cere
// o parolă (HTTP Basic, orice nume de utilizator). Nu e un sistem de conturi.
export function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (given === password) return NextResponse.next();
  }
  return new NextResponse("Autentificare necesară", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Calfa", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
