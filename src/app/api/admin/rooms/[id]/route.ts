import { connection, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages, chatRooms, sharedFiles, sharedTexts } from "@/db/schema";
import { getAdminSession } from "@/lib/server/admin-auth";
import { isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  await connection();

  const session = getAdminSession(request);
  if (!session) return jsonError("Unauthorized", 401);

  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid room ID", 400);

    const db = getDb();
    const [room] = await db
      .select({
        id: chatRooms.id,
        name: chatRooms.name,
        kind: chatRooms.kind,
        createdAt: chatRooms.createdAt,
        expiresAt: chatRooms.expiresAt,
      })
      .from(chatRooms)
      .where(eq(chatRooms.id, id))
      .limit(1);

    if (!room) return jsonError("Room not found", 404);

    if (room.kind === "chat") {
      const messages = await db
        .select({
          id: chatMessages.id,
          senderName: chatMessages.senderName,
          kind: chatMessages.kind,
          content: chatMessages.content,
          audioUrl: chatMessages.audioUrl,
          createdAt: chatMessages.createdAt,
        })
        .from(chatMessages)
        .where(eq(chatMessages.roomId, room.id))
        .orderBy(asc(chatMessages.createdAt))
        .limit(200);

      return NextResponse.json({
        ok: true,
        room: {
          id: room.id,
          name: room.name,
          kind: room.kind,
          createdAt: room.createdAt.getTime(),
          expiresAt: room.expiresAt.getTime(),
        },
        messages: messages.map((m) => ({
          id: m.id,
          senderName: m.senderName,
          kind: m.kind,
          content: m.content,
          audioUrl: m.audioUrl,
          createdAt: m.createdAt.getTime(),
        })),
        files: [],
        texts: [],
      });
    }

    const [files, texts] = await Promise.all([
      db
        .select({
          id: sharedFiles.id,
          name: sharedFiles.name,
          size: sharedFiles.size,
          category: sharedFiles.category,
          sameIpOnly: sharedFiles.sameIpOnly,
          createdAt: sharedFiles.createdAt,
        })
        .from(sharedFiles)
        .where(eq(sharedFiles.roomCode, room.id))
        .orderBy(desc(sharedFiles.createdAt))
        .limit(200),
      db
        .select({
          id: sharedTexts.id,
          content: sharedTexts.content,
          sameIpOnly: sharedTexts.sameIpOnly,
          createdAt: sharedTexts.createdAt,
        })
        .from(sharedTexts)
        .where(eq(sharedTexts.roomCode, room.id))
        .orderBy(desc(sharedTexts.createdAt))
        .limit(200),
    ]);

    return NextResponse.json({
      ok: true,
      room: {
        id: room.id,
        name: room.name,
        kind: room.kind,
        createdAt: room.createdAt.getTime(),
        expiresAt: room.expiresAt.getTime(),
      },
      messages: [],
      files: files.map((f) => ({
        id: f.id,
        name: f.name,
        size: Number(f.size),
        category: f.category,
        sameIpOnly: f.sameIpOnly,
        createdAt: f.createdAt.getTime(),
      })),
      texts: texts.map((t) => ({
        id: t.id,
        content: t.content,
        sameIpOnly: t.sameIpOnly,
        createdAt: t.createdAt.getTime(),
      })),
    });
  } catch (error) {
    console.error("[GET /api/admin/rooms/[id]]", error);
    return jsonError("Failed to inspect room", 500);
  }
}
