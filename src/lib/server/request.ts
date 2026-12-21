import { NextResponse } from "next/server";

export const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/**
 * Extracts caller IP address from standard proxy headers.
 * Falls back to 127.0.0.1 for local development requests.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "127.0.0.1";
}

export function getExpiresAt(from = Date.now()): Date {
  return new Date(from + ONE_MONTH_MS);
}

export function jsonError(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    details !== undefined ? { ok: false, error: message, details } : { ok: false, error: message },
    { status },
  );
}
