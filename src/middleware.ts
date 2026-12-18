import { NextResponse, type NextRequest } from "next/server";

// Pages that need a real account (when Firebase is set up).
// (/lecture and /quiz only show what is saved in that browser; the AI routes check the account themselves.)
const ACCOUNT_ROUTES = ["/calendar", "/library", "/review", "/cards", "/upload", "/account", "/folder", "/closet", "/visual", "/notes"];

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  // Stripe calls the webhook directly; it proves itself with a signature, not the site password.
  if (path === "/api/stripe/webhook") return NextResponse.next();

  // Optional lock for when Nursely is online: set APP_PASSWORD and the browser
  // asks for it once (any username). Without it, the app is open.
  const password = process.env.APP_PASSWORD;
  if (password) {
    const header = req.headers.get("authorization") || "";
    const [scheme, encoded] = header.split(" ");
    let pass: string | null = null;
    try {
      pass = scheme === "Basic" && encoded ? atob(encoded).split(":").slice(1).join(":") : null;
    } catch {
      pass = null; // not valid base64: treat as a wrong password instead of crashing
    }
    if (pass !== password) {
      return new NextResponse("Password required", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="Nursely"' },
      });
    }
  }

  if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY) return NextResponse.next();

  // The middleware can't run Firebase's server library, so it only checks that the login cookie
  // is there. Every server route that matters checks the cookie properly (src/lib/account.ts).
  const signedIn = Boolean(req.cookies.get("__session")?.value);

  const needsAccount = ACCOUNT_ROUTES.some((r) => path === r || path.startsWith(r + "/"));
  if (needsAccount && !signedIn) {
    const login = req.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path + req.nextUrl.search)}`;
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  // /api/extract is skipped because passing big uploads through here sometimes fails; it checks the login itself.
  matcher: ["/((?!api/extract|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|webmanifest)$).*)"],
};
