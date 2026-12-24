import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { setAdminSessionCookie, verifyAdminPassword } from "@/lib/server/admin-auth";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { getClientIp, jsonError } from "@/lib/server/request";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password").max(128),
});

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const limited = await checkRateLimitAsync({
      bucket: "admin:login",
      key: clientIp,
      limit: 12,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid credentials", 400);
    }

    const email = parsed.data.email.toLowerCase();
    const db = getDb();

    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);

    if (
      !user ||
      user.role !== "admin" ||
      !verifyAdminPassword(parsed.data.password, user.passwordHash)
    ) {
      return jsonError("Invalid email or password", 401);
    }

    const response = NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, role: "admin" as const },
    });

    setAdminSessionCookie(response, {
      id: user.id,
      email: user.email,
      role: "admin",
    });

    return response;
  } catch (error) {
    console.error("[POST /api/auth/login]", error);
    return jsonError("Sign in failed", 500);
  }
}
