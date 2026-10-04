type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Cap on tracked keys, so a flood of distinct IPs cannot grow the map without bound. */
const MAX_BUCKETS = 50_000;

/**
 * Fixed-window counter held in process memory.
 * ponytail: per-instance state. Behind several replicas or on serverless each instance
 * counts separately; move to a shared store (Redis) if that becomes the deployment.
 */
export function rateLimit(
  key: string,
  max = Number(process.env.CONTACT_RATE_LIMIT_MAX ?? 5),
  windowMs = Number(process.env.CONTACT_RATE_LIMIT_WINDOW_MS ?? 600_000),
): { ok: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt < now) {
    if (!existing && buckets.size >= MAX_BUCKETS) evict(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }

  if (existing.count >= max) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((existing.resetAt - now) / 1000),
    };
  }

  existing.count += 1;
  return { ok: true };
}

/** Drops expired buckets; if none have expired, drops the oldest tenth instead. */
function evict(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt < now) buckets.delete(key);
  }
  if (buckets.size < MAX_BUCKETS) return;
  let toDrop = MAX_BUCKETS / 10;
  for (const key of buckets.keys()) {
    if (toDrop-- <= 0) break;
    buckets.delete(key);
  }
}

/**
 * The caller's IP for rate limiting. X-Forwarded-For is client-controlled except for the
 * entries appended by our own proxies, so count from the right: TRUSTED_PROXY_HOPS is the
 * number of proxies in front of the app (1 for a single reverse proxy or a managed host,
 * 2 for a CDN in front of a reverse proxy).
 */
export function clientIp(headers: Headers): string {
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1));
  const forwarded = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  return forwarded.at(-hops) ?? forwarded[0] ?? headers.get("x-real-ip") ?? "unknown";
}
