import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages } from "@/db/schema";
import { deleteBlobUrls } from "@/lib/server/blob";
import { isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid message ID", 400);

    const senderId = request.headers.get("x-sender-id")?.trim() ?? "";
    if (!senderId) return jsonError("Missing sender identity", 400);

    const db = getDb();
    const [deleted] = await db
      .delete(chatMessages)
      .where(and(eq(chatMessages.id, id), eq(chatMessages.senderId, senderId)))
      .returning({ id: chatMessages.id, audioUrl: chatMessages.audioUrl });

    if (!deleted) return jsonError("Message not found", 404);

    if (deleted.audioUrl && deleted.audioUrl.startsWith("https://")) {
      try {
        await deleteBlobUrls([deleted.audioUrl]);
      } catch (blobError) {
        console.error("[DELETE /api/chat/[id]] Blob cleanup warning:", blobError);
      }
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("[DELETE /api/chat/[id]]", error);
    return jsonError("Failed to delete message", 500);
  }
}
