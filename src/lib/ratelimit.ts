import "server-only";

// Lightweight per-IP sliding-window rate limiter to protect API credits from automated abuse.
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS = 40;
const hits = new Map<string, number[]>();

export function checkRateLimit(req: Request): Response | null {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    return Response.json(
      { error: "Too many requests in a short time. Take a quick breather and try again in a few minutes." },
      { status: 429 },
    );
  }
  recent.push(now);
  hits.set(ip, recent);
  // Prevent unbounded memory growth on long-lived instances.
  if (hits.size > 1000) {
    for (const [k, arr] of hits) {
      if (!arr.some((t) => now - t < WINDOW_MS)) hits.delete(k);
    }
  }
  return null;
}

export const MAX_NOTES_CHARS = 250_000;
