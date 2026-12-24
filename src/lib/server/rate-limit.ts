import { isRedisConfigured, redisPipeline } from "@/lib/server/redis";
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
  bucket: string;
  key: string;
  limit: number;
  windowMs: number;
}

function buildLimitResponse(limit: number, retryAfterSec: number) {
  const response = jsonError(
    `Too many requests. Try again in ${retryAfterSec}s.`,
    429,
  );
  response.headers.set("Retry-After", String(retryAfterSec));
  response.headers.set("X-RateLimit-Limit", String(limit));
  response.headers.set("X-RateLimit-Remaining", "0");
  return response;
}

/**
 * Synchronous in-memory fixed-window limiter.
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
    return buildLimitResponse(limit, retryAfterSec);
  }

  current.count += 1;
  return null;
}

/**
 * Redis-backed distributed rate limiter when Upstash Redis env vars are set;
 * seamlessly falls back to in-memory limiting otherwise.
 */
export async function checkRateLimitAsync(options: RateLimitOptions) {
  if (!isRedisConfigured()) {
    return checkRateLimit(options);
  }

  const redisKey = `rl:${options.bucket}:${options.key}`;
  const res = await redisPipeline<number>([
    ["INCR", redisKey],
    ["PTTL", redisKey],
  ]);

  if (!res) {
    return checkRateLimit(options);
  }

  const count = Number(res[0] ?? 1);
  let pttl = Number(res[1] ?? -1);

  if (count === 1 || pttl < 0) {
    await redisPipeline([["PEXPIRE", redisKey, options.windowMs]]);
    pttl = options.windowMs;
  }

  if (count > options.limit) {
    const retryAfterSec = Math.max(1, Math.ceil(pttl / 1000));
    return buildLimitResponse(options.limit, retryAfterSec);
  }

  return null;
}
