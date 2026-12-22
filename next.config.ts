import type { NextConfig } from "next";

// Firebase's login pages, served through our own address so Google's sign-in screen says
// "nursely.me" instead of "nursely-17405.firebaseapp.com". Used once NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
// is www.nursely.me AND https://www.nursely.me/__/auth/handler is an allowed redirect in Google Cloud.
const FIREBASE_LOGIN_HOST = `https://${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "nursely-17405"}.firebaseapp.com`;

const nextConfig: NextConfig = {
  devIndicators: false,
  // Lecture, quiz and folder pages hold nothing from the server (it is all on the device), so going back to one
  // within 10 minutes doesn't need to ask again.
  experimental: { staleTimes: { dynamic: 600 } },
  // Bundle Firebase's server library instead of loading it from node_modules: one of its parts (jose 6)
  // can only be import()-ed, which Node 22.11 can't do from require(). Bundling sidesteps that.
  transpilePackages: ["firebase-admin", "jwks-rsa", "jose"],
  async rewrites() {
    return [
      { source: "/__/auth/:path*", destination: `${FIREBASE_LOGIN_HOST}/__/auth/:path*` },
      { source: "/__/firebase/:path*", destination: `${FIREBASE_LOGIN_HOST}/__/firebase/:path*` },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
          // A light policy that can't break scripts or styles: no plugins, no <base> hijacking, no framing.
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
        ],
      },
      // The big 3D files: use the saved copy for a day, then check for a newer one in the background.
      {
        source: "/:folder(anatomy|bear)/:file(.*\\.glb)",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      // Firebase opens its login helper in a hidden frame on our own pages. Must come after the DENY rule.
      {
        source: "/__/auth/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
