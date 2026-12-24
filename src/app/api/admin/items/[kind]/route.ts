import { NextResponse } from "next/server";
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

type RouteContext = { params: Promise<{ kind: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const session = getAdminSession(request);
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const { kind } = await context.params;
    const db = getDb();
    let deletedCount = 0;
    const blobUrls: string[] = [];

    if (kind === "rooms" || kind === "all") {
      const deleted = await db
        .delete(chatRooms)
        .returning({ id: chatRooms.id });
      deletedCount += deleted.length;
    }

    if (kind === "chats" || kind === "all") {
      const deleted = await db
        .delete(chatMessages)
        .returning({ id: chatMessages.id, audioUrl: chatMessages.audioUrl });
      await db.delete(chatRoomReads);
      deletedCount += deleted.length;
      for (const row of deleted) {
        if (row.audioUrl && row.audioUrl.startsWith("https://")) {
          blobUrls.push(row.audioUrl);
        }
      }
    }

    if (kind === "files" || kind === "all") {
      const deleted = await db
        .delete(sharedFiles)
        .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey });
      deletedCount += deleted.length;
      for (const row of deleted) {
        if (row.storageKey.startsWith("https://")) {
          blobUrls.push(row.storageKey);
        }
      }
    }

    if (kind === "texts" || kind === "all") {
      const deleted = await db
        .delete(sharedTexts)
        .returning({ id: sharedTexts.id });
      deletedCount += deleted.length;
    }

    if (!["rooms", "files", "texts", "chats", "all"].includes(kind)) {
      return jsonError("Unknown bulk delete kind", 400);
    }

    if (blobUrls.length > 0) {
      deleteBlobUrls(blobUrls).catch((err) => {
        console.error("[DELETE /api/admin/items/[kind]] Blob cleanup warn:", err);
      });
    }

    return NextResponse.json({ ok: true, kind, deletedCount });
  } catch (error) {
    console.error("[DELETE /api/admin/items/[kind]]", error);
    return jsonError("Failed to delete items", 500);
  }
}
