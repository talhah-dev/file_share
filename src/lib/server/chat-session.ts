import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import type { NextResponse } from "next/server";

const COOKIE_NAME = "filzo_chat_sid";

function getSecret(): string {
  return (
    process.env.CHAT_COOKIE_SECRET ||
    process.env.ROOM_COOKIE_SECRET ||
    process.env.CRON_SECRET ||
    process.env.DATABASE_URL ||
    "filzo-local-dev-chat-secret"
  );
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    if (part.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

/**
 * Returns the verified anonymous chat sender ID from the httpOnly signed cookie,
 * or `null` if missing/tampered.
 */
export function getVerifiedChatSenderId(request: Request): string | null {
  const raw = parseCookie(request.headers.get("cookie"), COOKIE_NAME);
  if (!raw) return null;

  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx === -1) return null;

  const sid = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!sid || !sig) return null;

  const expected = sign(sid);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  return sid;
}

/**
 * Ensures the caller has a verified anonymous sender ID.
 * If missing, generates a new one (caller must persist it via `attachChatSessionCookie`).
 */
export function resolveOrCreateChatSenderId(request: Request): {
  senderId: string;
  isNew: boolean;
} {
  const existing = getVerifiedChatSenderId(request);
  if (existing) return { senderId: existing, isNew: false };
  return { senderId: randomUUID(), isNew: true };
}

export function attachChatSessionCookie(
  response: NextResponse,
  senderId: string,
): void {
  const sig = sign(senderId);
  response.cookies.set({
    name: COOKIE_NAME,
    value: `${senderId}.${sig}`,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days anonymous identity
  });
}
