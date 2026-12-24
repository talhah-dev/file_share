import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages } from "@/db/schema";
import { deleteBlobUrls } from "@/lib/server/blob";
import { getVerifiedChatSenderId } from "@/lib/server/chat-session";
import { isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid message ID", 400);

    // Strictly verify sender identity from HMAC-signed httpOnly cookie (no header spoofing).
    const verifiedSenderId = getVerifiedChatSenderId(request);
    if (!verifiedSenderId) {
      return jsonError("Missing or invalid chat session", 401);
    }

    const db = getDb();
    const [deleted] = await db
      .delete(chatMessages)
      .where(
        and(eq(chatMessages.id, id), eq(chatMessages.senderId, verifiedSenderId)),
      )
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
