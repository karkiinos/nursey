import { NextResponse, type NextRequest } from "next/server";

// Optional lock for when Nursely is online: set APP_PASSWORD and the browser
// asks for it once (any username). Without it, the app is open - fine on your own computer.
export function middleware(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();
  const header = req.headers.get("authorization") || "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const pass = atob(encoded).split(":").slice(1).join(":");
    if (pass === password) return NextResponse.next();
  }
  return new NextResponse("Password required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Nursely"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
