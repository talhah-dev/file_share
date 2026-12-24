import { connection, NextResponse } from "next/server";
import { and, eq, gt, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages } from "@/db/schema";
import { getClientIp, jsonError } from "@/lib/server/request";

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const afterRaw = Number(url.searchParams.get("after") ?? 0);
    const afterDate =
      Number.isFinite(afterRaw) && afterRaw > 0
        ? new Date(afterRaw)
        : new Date(Date.now() - 24 * 60 * 60 * 1000);

    const senderId = url.searchParams.get("senderId")?.trim() ?? "";
    const clientIp = getClientIp(request);
    const now = new Date();
    const db = getDb();

    const conditions = [
      gt(chatMessages.expiresAt, now),
      gt(chatMessages.createdAt, afterDate),
      or(
        eq(chatMessages.scope, "global"),
        and(eq(chatMessages.scope, "same-ip"), eq(chatMessages.senderIp, clientIp)),
      )!,
    ];

    if (senderId) {
      conditions.push(sql`${chatMessages.senderId} <> ${senderId}`);
    }

    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(chatMessages)
      .where(and(...conditions));

    const count = row?.count ?? 0;

    return NextResponse.json({
      ok: true,
      hasUnread: count > 0,
      count,
      serverTime: now.getTime(),
    });
  } catch (error) {
    console.error("[GET /api/chat/unread]", error);
    return jsonError("Failed to check unread messages", 500);
  }
}
