import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { siteVisits } from "@/db/schema";
import { getClientIp, jsonError } from "@/lib/server/request";

const visitSchema = z.object({
  visitorId: z.string().trim().min(4).max(80).optional(),
  path: z.string().trim().min(1).max(120).default("/"),
});

// Deduplicate rapid reloads from the same visitor+path within 5 minutes
const recentVisits = new Map<string, number>();
const DEDUPE_MS = 5 * 60 * 1000;

export async function POST(request: Request) {
  try {
    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) return jsonError("Invalid payload", 400);

    const path = parsed.data.path.startsWith("/") ? parsed.data.path : "/";
    // Never log admin routes as public site visits
    if (path.startsWith("/auth") || path.startsWith("/dashboard")) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const visitorId =
      parsed.data.visitorId || `ip:${getClientIp(request)}`;
    const now = Date.now();
    const dedupeKey = `${visitorId}:${path}`;
    const prev = recentVisits.get(dedupeKey) ?? 0;

    if (now - prev < DEDUPE_MS) {
      return NextResponse.json({ ok: true, deduped: true });
    }
    recentVisits.set(dedupeKey, now);

    if (recentVisits.size > 5000) {
      for (const [k, ts] of recentVisits) {
        if (now - ts >= DEDUPE_MS) recentVisits.delete(k);
      }
    }

    const db = getDb();
    await db.insert(siteVisits).values({ visitorId, path });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/analytics/visit]", error);
    return jsonError("Failed to record visit", 500);
  }
}
