import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Pages that need a real account (when Supabase is set up).
// (/lecture and /quiz stay open so visitors can try the sample lecture; the AI routes check the account themselves.)
const ACCOUNT_ROUTES = ["/calendar", "/library", "/review", "/cards", "/upload", "/account", "/folder"];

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
    const pass = scheme === "Basic" && encoded ? atob(encoded).split(":").slice(1).join(":") : null;
    if (pass !== password) {
      return new NextResponse("Password required", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="Nursely"' },
      });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.next();

  // Keep the Supabase login cookie fresh on every request.
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const needsAccount = ACCOUNT_ROUTES.some((r) => path === r || path.startsWith(r + "/"));
  if (needsAccount && !user) {
    const login = req.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path + req.nextUrl.search)}`;
    return NextResponse.redirect(login);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|webmanifest)$).*)"],
};
