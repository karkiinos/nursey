import "server-only";

// Rough, per-server limiter for cheap routes such as feedback. Vercel runs many servers, so it is only a soft brake.
// AI routes are limited per student in Firestore instead (BURST_MAX in account.ts).
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS = 40;
const hits = new Map<string, number[]>();

export function checkRateLimit(key: string): Response | null {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    return Response.json(
      { error: "Too many requests in a short time. Take a quick breather and try again in a few minutes." },
      { status: 429 },
    );
  }
  recent.push(now);
  hits.set(key, recent);
  // Prevent unbounded memory growth on long-lived instances.
  if (hits.size > 1000) {
    for (const [k, arr] of hits) {
      if (!arr.some((t) => now - t < WINDOW_MS)) hits.delete(k);
    }
  }
  return null;
}

export const MAX_NOTES_CHARS = 250_000;
