import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { chatMessageReactions, chatMessages } from "@/db/schema";
import {
  CHAT_REACTION_EMOJIS,
  type ChatReactionSummary,
} from "@/lib/chat-reactions";
import { hasRoomAccess } from "@/lib/server/chat-rooms";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";

const reactSchema = z.object({
  senderId: z.string().trim().min(4).max(80),
  emoji: z.enum(CHAT_REACTION_EMOJIS),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid message ID", 400);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = reactSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid reaction", 400);
    }

    const db = getDb();
    const [msg] = await db
      .select({
        id: chatMessages.id,
        scope: chatMessages.scope,
        roomId: chatMessages.roomId,
        senderIp: chatMessages.senderIp,
      })
      .from(chatMessages)
      .where(eq(chatMessages.id, id))
      .limit(1);

    if (!msg) return jsonError("Message not found", 404);

    if (msg.scope === "private" && msg.roomId && !hasRoomAccess(request, msg.roomId)) {
      return jsonError("Room access denied", 403);
    }

    if (msg.scope === "same-ip" && msg.senderIp !== getClientIp(request)) {
      return jsonError("Forbidden", 403);
    }

    const { senderId, emoji } = parsed.data;

    // Toggle reaction on/off
    const [existing] = await db
      .select({ id: chatMessageReactions.id })
      .from(chatMessageReactions)
      .where(
        and(
          eq(chatMessageReactions.messageId, id),
          eq(chatMessageReactions.senderId, senderId),
          eq(chatMessageReactions.emoji, emoji),
        ),
      )
      .limit(1);

    if (existing) {
      await db
        .delete(chatMessageReactions)
        .where(eq(chatMessageReactions.id, existing.id));
    } else {
      await db.insert(chatMessageReactions).values({
        messageId: id,
        senderId,
        emoji,
      });
    }

    // Recompute summary for this message
    const allReactions = await db
      .select({
        emoji: chatMessageReactions.emoji,
        senderId: chatMessageReactions.senderId,
      })
      .from(chatMessageReactions)
      .where(eq(chatMessageReactions.messageId, id));

    const map = new Map<string, { count: number; reactedByMe: boolean }>();
    for (const r of allReactions) {
      const entry = map.get(r.emoji) ?? { count: 0, reactedByMe: false };
      entry.count += 1;
      if (r.senderId === senderId) entry.reactedByMe = true;
      map.set(r.emoji, entry);
    }

    const reactions: ChatReactionSummary[] = Array.from(map.entries()).map(
      ([em, info]) => ({
        emoji: em,
        count: info.count,
        reactedByMe: info.reactedByMe,
      }),
    );

    return NextResponse.json({ ok: true, messageId: id, reactions });
  } catch (error) {
    console.error("[POST /api/chat/[id]/react]", error);
    return jsonError("Failed to update reaction", 500);
  }
}
