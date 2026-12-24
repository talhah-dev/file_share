import { jsonError } from "@/lib/server/request";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastPrune = 0;

function pruneExpired(now: number) {
  if (now - lastPrune < 60_000) return;
  lastPrune = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitOptions {
  /** Logical namespace, e.g. "texts:post" or "chat:post" */
  bucket: string;
  /** Caller identifier (usually client IP) */
  key: string;
  /** Max allowed requests within `windowMs` */
  limit: number;
  /** Window duration in milliseconds */
  windowMs: number;
}

/**
 * Lightweight fixed-window per-IP rate limiter.
 * Returns a 429 NextResponse when exceeded, or `null` if allowed.
 */
export function checkRateLimit({
  bucket,
  key,
  limit,
  windowMs,
}: RateLimitOptions) {
  const now = Date.now();
  pruneExpired(now);

  const id = `${bucket}:${key}`;
  const current = buckets.get(id);

  if (!current || current.resetAt <= now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (current.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    const response = jsonError(
      `Too many requests. Try again in ${retryAfterSec}s.`,
      429,
    );
    response.headers.set("Retry-After", String(retryAfterSec));
    response.headers.set("X-RateLimit-Limit", String(limit));
    response.headers.set("X-RateLimit-Remaining", "0");
    return response;
  }

  current.count += 1;
  return null;
}
