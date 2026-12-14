import { NextResponse, type NextRequest } from "next/server";
import { passwordOk } from "@/lib/auth";

export function proxy(request: NextRequest) {
  if (passwordOk(request.headers.get("authorization"))) return NextResponse.next();
  return new NextResponse("Autentificare necesară", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Atelier", charset="UTF-8"' },
  });
}

// Chatul public (/a/...) nu cere parolă.
export const config = {
  matcher: ["/((?!a/|_next/static|_next/image|favicon.ico).*)"],
};
