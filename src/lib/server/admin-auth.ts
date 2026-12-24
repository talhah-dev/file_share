import { createHmac, scryptSync, timingSafeEqual } from "crypto";
import type { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "filzo_admin_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export interface AdminSessionPayload {
  sub: string;
  email: string;
  role: "admin";
  exp: number;
}

function getSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.CRON_SECRET ||
    process.env.DATABASE_URL ||
    "filzo-local-dev-admin-secret"
  );
}

export function verifyAdminPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = scryptSync(password, salt, 32);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function sign(payloadB64: string): string {
  return createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

export function parseAdminCookieFromHeader(cookieHeader: string | null): AdminSessionPayload | null {
  if (!cookieHeader) return null;
  let raw: string | null = null;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    if (part.slice(0, eqIdx).trim() === ADMIN_COOKIE_NAME) {
      raw = decodeURIComponent(part.slice(eqIdx + 1).trim());
      break;
    }
  }
  if (!raw) return null;

  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx === -1) return null;
  const payloadB64 = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const expected = sign(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as AdminSessionPayload;
    if (
      parsed.role !== "admin" ||
      typeof parsed.sub !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAdminSession(request: Request): AdminSessionPayload | null {
  return parseAdminCookieFromHeader(request.headers.get("cookie"));
}

export function setAdminSessionCookie(
  response: NextResponse,
  user: { id: string; email: string; role: "admin" },
): void {
  const payload: AdminSessionPayload = {
    sub: user.id,
    email: user.email,
    role: "admin",
    exp: Date.now() + SESSION_TTL_SEC * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = sign(payloadB64);

  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: `${payloadB64}.${sig}`,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SEC,
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
