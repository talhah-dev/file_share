import { NextResponse } from "next/server";
import { lte } from "drizzle-orm";
import { getDb } from "@/db";
import {
  chatMessages,
  chatRoomReads,
  chatRooms,
  sharedFiles,
  sharedTexts,
} from "@/db/schema";
import { getAdminSession } from "@/lib/server/admin-auth";
import { deleteBlobUrls } from "@/lib/server/blob";
import { jsonError } from "@/lib/server/request";

export async function POST(request: Request) {
  const session = getAdminSession(request);
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const db = getDb();
    const now = new Date();
    const staleReadsBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [deletedTexts, deletedFiles, deletedChats, deletedRooms] = await Promise.all([
      db
        .delete(sharedTexts)
        .where(lte(sharedTexts.expiresAt, now))
        .returning({ id: sharedTexts.id }),
      db
        .delete(sharedFiles)
        .where(lte(sharedFiles.expiresAt, now))
        .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey }),
      db
        .delete(chatMessages)
        .where(lte(chatMessages.expiresAt, now))
        .returning({ id: chatMessages.id, audioUrl: chatMessages.audioUrl }),
      db
        .delete(chatRooms)
        .where(lte(chatRooms.expiresAt, now))
        .returning({ id: chatRooms.id }),
    ]);

    await db.delete(chatRoomReads).where(lte(chatRoomReads.lastReadAt, staleReadsBefore));

    const blobUrls = [
      ...deletedFiles.map((r) => r.storageKey).filter((k) => k.startsWith("https://")),
      ...deletedChats
        .map((r) => r.audioUrl)
        .filter((u): u is string => Boolean(u && u.startsWith("https://"))),
    ];
    if (blobUrls.length > 0) {
      deleteBlobUrls(blobUrls).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      deletedTexts: deletedTexts.length,
      deletedFiles: deletedFiles.length,
      deletedChats: deletedChats.length,
      deletedRooms: deletedRooms.length,
      cleanedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("[POST /api/admin/cleanup]", error);
    return jsonError("Cleanup failed", 500);
  }
}
