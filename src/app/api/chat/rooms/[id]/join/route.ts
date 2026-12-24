import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { chatRooms } from "@/db/schema";
import { grantRoomAccessCookie, verifyRoomPassword } from "@/lib/server/chat-rooms";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";

const joinSchema = z.object({
  password: z.string().trim().min(1, "Enter the room password").max(64),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid room ID", 400);

    const clientIp = getClientIp(request);
    const limited = checkRateLimit({
      bucket: "chat-rooms:join",
      key: clientIp,
      limit: 20,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = joinSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid password", 400);
    }

    const db = getDb();
    const [room] = await db
      .select()
      .from(chatRooms)
      .where(and(eq(chatRooms.id, id), gt(chatRooms.expiresAt, new Date())))
      .limit(1);

    if (!room) return jsonError("Room not found or expired", 404);

    if (!verifyRoomPassword(parsed.data.password, room.passwordHash)) {
      return jsonError("Incorrect password", 401);
    }

    const response = NextResponse.json({
      ok: true,
      room: {
        id: room.id,
        name: room.name,
        createdAt: room.createdAt.getTime(),
        expiresAt: room.expiresAt.getTime(),
      },
    });

    grantRoomAccessCookie(response, request, room.id);
    return response;
  } catch (error) {
    console.error("[POST /api/chat/rooms/[id]/join]", error);
    return jsonError("Failed to join room", 500);
  }
}
