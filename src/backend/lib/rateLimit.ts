/**
 * Small in-memory fixed-window rate limiter.
 *
 * Good enough to slow down password guessing on a single server process.
 * For multi-instance deployments swap the Map for a shared store (e.g. Redis).
 */
function trustProxy() {
  const value = process.env.TRUST_PROXY;
  return value === "1" || value?.toLowerCase() === "true";
}

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets (only meaningful when blocked). */
  retryAfter: number;
}

/** Counts one attempt for `key`; blocks once `limit` is exceeded within `windowMs`. */
export function hitRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();

  // Opportunistic cleanup so the map cannot grow without bound.
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return { allowed: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfter: 0 };
}

/** Forget a key, e.g. after a successful login. */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/**
 * Best-effort client IP. Proxy headers are spoofable by a direct client, so they are
 * only honoured when the deployment explicitly declares a trusted reverse proxy
 * (`TRUST_PROXY=1`). Otherwise every caller shares the "unknown" bucket, which is
 * safe for spam protection and still avoids trusting attacker-controlled data.
 */
export function clientIp(req: Request): string {
  if (!trustProxy()) return "unknown";
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}
