import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages, chatRooms, sharedFiles, sharedTexts } from "@/db/schema";
import { getAdminSession } from "@/lib/server/admin-auth";
import { deleteBlobUrls } from "@/lib/server/blob";
import { isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ kind: string; id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const session = getAdminSession(request);
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const { kind, id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid ID", 400);

    const db = getDb();

    if (kind === "text") {
      const [deleted] = await db
        .delete(sharedTexts)
        .where(eq(sharedTexts.id, id))
        .returning({ id: sharedTexts.id });
      if (!deleted) return jsonError("Text not found", 404);
      return NextResponse.json({ ok: true, kind, id });
    }

    if (kind === "file") {
      const [deleted] = await db
        .delete(sharedFiles)
        .where(eq(sharedFiles.id, id))
        .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey });
      if (!deleted) return jsonError("File not found", 404);
      if (deleted.storageKey.startsWith("https://")) {
        deleteBlobUrls([deleted.storageKey]).catch(() => {});
      }
      return NextResponse.json({ ok: true, kind, id });
    }

    if (kind === "room") {
      const [deleted] = await db
        .delete(chatRooms)
        .where(eq(chatRooms.id, id))
        .returning({ id: chatRooms.id });
      if (!deleted) return jsonError("Room not found", 404);
      return NextResponse.json({ ok: true, kind, id });
    }

    if (kind === "chat") {
      const [deleted] = await db
        .delete(chatMessages)
        .where(eq(chatMessages.id, id))
        .returning({ id: chatMessages.id, audioUrl: chatMessages.audioUrl });
      if (!deleted) return jsonError("Message not found", 404);
      if (deleted.audioUrl && deleted.audioUrl.startsWith("https://")) {
        deleteBlobUrls([deleted.audioUrl]).catch(() => {});
      }
      return NextResponse.json({ ok: true, kind, id });
    }

    return jsonError("Unknown item kind", 400);
  } catch (error) {
    console.error("[DELETE /api/admin/items]", error);
    return jsonError("Failed to delete item", 500);
  }
}
