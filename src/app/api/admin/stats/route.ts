import { connection, NextResponse } from "next/server";
import { desc, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  chatMessageReactions,
  chatMessages,
  chatRooms,
  sharedFiles,
  sharedTexts,
  siteVisits,
} from "@/db/schema";
import { getAdminSession } from "@/lib/server/admin-auth";
import { jsonError } from "@/lib/server/request";

export async function GET(request: Request) {
  await connection();

  const session = getAdminSession(request);
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const db = getDb();
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

    const [
      visitsAllRow,
      visitsTodayRow,
      uniqueTodayRow,
      liveNowRow,
      textsRow,
      filesRow,
      fileGroupsRow,
      chatsRow,
      voiceRow,
      reactionsRow,
      chatRoomsRow,
      shareRoomsRow,
      dailyVisits,
      dailyTexts,
      dailyFiles,
      dailyChats,
      recentRooms,
      recentFiles,
      recentTexts,
      recentChats,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(siteVisits),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(siteVisits)
        .where(gt(siteVisits.createdAt, startOfToday)),
      db
        .select({ count: sql<number>`count(distinct ${siteVisits.visitorId})::int` })
        .from(siteVisits)
        .where(gt(siteVisits.createdAt, startOfToday)),
      db
        .select({ count: sql<number>`count(distinct ${siteVisits.visitorId})::int` })
        .from(siteVisits)
        .where(gt(siteVisits.createdAt, fiveMinAgo)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(sharedTexts)
        .where(gt(sharedTexts.expiresAt, now)),
      db
        .select({
          count: sql<number>`count(*)::int`,
          bytes: sql<number>`coalesce(sum(${sharedFiles.size}), 0)::bigint`,
        })
        .from(sharedFiles)
        .where(gt(sharedFiles.expiresAt, now)),
      db
        .select({ count: sql<number>`count(distinct ${sharedFiles.groupId})::int` })
        .from(sharedFiles)
        .where(gt(sharedFiles.expiresAt, now)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(chatMessages)
        .where(gt(chatMessages.expiresAt, now)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(chatMessages)
        .where(sql`${chatMessages.expiresAt} > ${now} AND ${chatMessages.kind} = 'voice'`),
      db.select({ count: sql<number>`count(*)::int` }).from(chatMessageReactions),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(chatRooms)
        .where(sql`${chatRooms.expiresAt} > ${now} AND ${chatRooms.kind} = 'chat'`),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(chatRooms)
        .where(sql`${chatRooms.expiresAt} > ${now} AND ${chatRooms.kind} = 'share'`),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${siteVisits.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(siteVisits)
        .where(gt(siteVisits.createdAt, sevenDaysAgo))
        .groupBy(sql`date_trunc('day', ${siteVisits.createdAt} AT TIME ZONE 'UTC')`),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${sharedTexts.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(sharedTexts)
        .where(gt(sharedTexts.createdAt, sevenDaysAgo))
        .groupBy(sql`date_trunc('day', ${sharedTexts.createdAt} AT TIME ZONE 'UTC')`),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${sharedFiles.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(sharedFiles)
        .where(gt(sharedFiles.createdAt, sevenDaysAgo))
        .groupBy(sql`date_trunc('day', ${sharedFiles.createdAt} AT TIME ZONE 'UTC')`),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${chatMessages.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(chatMessages)
        .where(gt(chatMessages.createdAt, sevenDaysAgo))
        .groupBy(sql`date_trunc('day', ${chatMessages.createdAt} AT TIME ZONE 'UTC')`),
      db
        .select({
          id: chatRooms.id,
          name: chatRooms.name,
          kind: chatRooms.kind,
          createdAt: chatRooms.createdAt,
          expiresAt: chatRooms.expiresAt,
        })
        .from(chatRooms)
        .where(gt(chatRooms.expiresAt, now))
        .orderBy(desc(chatRooms.createdAt))
        .limit(40),
      db
        .select({
          id: sharedFiles.id,
          name: sharedFiles.name,
          size: sharedFiles.size,
          category: sharedFiles.category,
          sameIpOnly: sharedFiles.sameIpOnly,
          roomCode: sharedFiles.roomCode,
          createdAt: sharedFiles.createdAt,
        })
        .from(sharedFiles)
        .where(gt(sharedFiles.expiresAt, now))
        .orderBy(desc(sharedFiles.createdAt))
        .limit(40),
      db
        .select({
          id: sharedTexts.id,
          content: sharedTexts.content,
          sameIpOnly: sharedTexts.sameIpOnly,
          roomCode: sharedTexts.roomCode,
          createdAt: sharedTexts.createdAt,
        })
        .from(sharedTexts)
        .where(gt(sharedTexts.expiresAt, now))
        .orderBy(desc(sharedTexts.createdAt))
        .limit(40),
      db
        .select({
          id: chatMessages.id,
          senderName: chatMessages.senderName,
          scope: chatMessages.scope,
          kind: chatMessages.kind,
          content: chatMessages.content,
          createdAt: chatMessages.createdAt,
        })
        .from(chatMessages)
        .where(gt(chatMessages.expiresAt, now))
        .orderBy(desc(chatMessages.createdAt))
        .limit(40),
    ]);

    // Ensure non-empty daily buckets for all 7 days
    const toMap = (rows: { day: string; count: number }[]) =>
      new Map(rows.map((r) => [r.day, Number(r.count) || 0]));
    const vMap = toMap(dailyVisits);
    const tMap = toMap(dailyTexts);
    const fMap = toMap(dailyFiles);
    const cMap = toMap(dailyChats);

    const trend = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sevenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC",
      });
      return {
        day: key,
        label,
        visits: vMap.get(key) ?? 0,
        texts: tMap.get(key) ?? 0,
        files: fMap.get(key) ?? 0,
        chats: cMap.get(key) ?? 0,
      };
    });

    // Quick count of same-IP vs global items
    const [sameIpFilesRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(sharedFiles)
      .where(eq(sharedFiles.sameIpOnly, true));

    return NextResponse.json({
      ok: true,
      admin: { email: session.email, role: session.role },
      kpis: {
        liveVisitors: liveNowRow[0]?.count ?? 0,
        totalVisits: visitsAllRow[0]?.count ?? 0,
        visitsToday: visitsTodayRow[0]?.count ?? 0,
        uniqueToday: uniqueTodayRow[0]?.count ?? 0,
        texts: textsRow[0]?.count ?? 0,
        files: filesRow[0]?.count ?? 0,
        sameIpFiles: sameIpFilesRow?.count ?? 0,
        storageBytes: Number(filesRow[0]?.bytes ?? 0),
        fileGroups: fileGroupsRow[0]?.count ?? 0,
        chatMessages: chatsRow[0]?.count ?? 0,
        voiceNotes: voiceRow[0]?.count ?? 0,
        reactions: reactionsRow[0]?.count ?? 0,
        chatRooms: chatRoomsRow[0]?.count ?? 0,
        shareRooms: shareRoomsRow[0]?.count ?? 0,
      },
      trend,
      recent: {
        rooms: recentRooms.map((r) => ({
          id: r.id,
          name: r.name,
          kind: r.kind,
          createdAt: r.createdAt.getTime(),
          expiresAt: r.expiresAt.getTime(),
        })),
        files: recentFiles.map((f) => ({
          id: f.id,
          name: f.name,
          size: Number(f.size),
          category: f.category,
          sameIpOnly: f.sameIpOnly,
          roomCode: f.roomCode,
          createdAt: f.createdAt.getTime(),
        })),
        texts: recentTexts.map((t) => ({
          id: t.id,
          preview: t.content.slice(0, 140),
          sameIpOnly: t.sameIpOnly,
          roomCode: t.roomCode,
          createdAt: t.createdAt.getTime(),
        })),
        chats: recentChats.map((c) => ({
          id: c.id,
          senderName: c.senderName,
          scope: c.scope,
          kind: c.kind,
          preview: c.kind === "voice" ? "Voice note" : c.content.slice(0, 120),
          createdAt: c.createdAt.getTime(),
        })),
      },
      serverTime: now.getTime(),
    });
  } catch (error) {
    console.error("[GET /api/admin/stats]", error);
    return jsonError("Failed to load dashboard stats", 500);
  }
}
