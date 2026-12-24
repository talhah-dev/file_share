import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import type { NextResponse } from "next/server";

const COOKIE_NAME = "filzo_chat_rooms";
const MAX_UNLOCKED_ROOMS = 24;

// Stable fallback for local dev when CRON_SECRET / ROOM_COOKIE_SECRET is not set.
function getSigningSecret(): string {
  return (
    process.env.ROOM_COOKIE_SECRET ||
    process.env.CRON_SECRET ||
    process.env.DATABASE_URL ||
    "filzo-local-dev-room-secret"
  );
}

export function hashRoomPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyRoomPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = scryptSync(password, salt, 32);
    const expected = Buffer.from(keyHex, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(payloadB64)
    .digest("base64url");
}

function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function getUnlockedRoomIds(request: Request): Set<string> {
  const raw = parseCookieValue(request.headers.get("cookie"), COOKIE_NAME);
  if (!raw) return new Set();

  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx === -1) return new Set();
  const payloadB64 = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return new Set();

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return new Set();
  }

  try {
    const json = Buffer.from(payloadB64, "base64url").toString("utf8");
    const ids = JSON.parse(json);
    if (!Array.isArray(ids)) return new Set();
    return new Set(ids.filter((id): id is string => typeof id === "string"));
  } catch {
    return new Set();
  }
}

export function hasRoomAccess(request: Request, roomId: string): boolean {
  return getUnlockedRoomIds(request).has(roomId);
}

export function grantRoomAccessCookie(
  response: NextResponse,
  request: Request,
  roomId: string,
): void {
  const ids = Array.from(getUnlockedRoomIds(request));
  if (!ids.includes(roomId)) ids.unshift(roomId);
  const trimmed = ids.slice(0, MAX_UNLOCKED_ROOMS);
  const payloadB64 = Buffer.from(JSON.stringify(trimmed), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  const value = `${payloadB64}.${sig}`;

  response.cookies.set({
    name: COOKIE_NAME,
    value,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours (rooms expire nightly at 12:00 AM UTC)
  });
}
