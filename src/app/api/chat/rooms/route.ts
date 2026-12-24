import { connection, NextResponse } from "next/server";
import { and, desc, eq, gt, ilike, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { chatRooms } from "@/db/schema";
import { grantRoomAccessCookie, hashRoomPassword } from "@/lib/server/chat-rooms";
import { checkRateLimit } from "@/lib/server/rate-limit";
import {
  getChatExpiresAt,
  getClientIp,
  getExpiresAt,
  jsonError,
} from "@/lib/server/request";

let lastRoomPruneMs = 0;

const roomKindSchema = z.enum(["chat", "share"]).default("chat");

const createRoomSchema = z.object({
  kind: roomKindSchema,
  name: z
    .string()
    .trim()
    .min(2, "Room name must be at least 2 characters")
    .max(40, "Room name must be 40 characters or less"),
  password: z
    .string()
    .trim()
    .min(2, "Password must be at least 2 characters")
    .max(64, "Password must be 64 characters or less"),
});

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const kindParsed = roomKindSchema.safeParse(url.searchParams.get("kind") ?? undefined);
    const kind = kindParsed.success ? kindParsed.data : "chat";

    const db = getDb();
    const now = new Date();

    // Auto-purge expired rooms at most once per minute (cascades chat messages).
    if (now.getTime() - lastRoomPruneMs >= 60_000) {
      lastRoomPruneMs = now.getTime();
      await db.delete(chatRooms).where(lte(chatRooms.expiresAt, now));
    }

    const rows = await db
      .select({
        id: chatRooms.id,
        name: chatRooms.name,
        kind: chatRooms.kind,
        createdAt: chatRooms.createdAt,
        expiresAt: chatRooms.expiresAt,
      })
      .from(chatRooms)
      .where(and(eq(chatRooms.kind, kind), gt(chatRooms.expiresAt, now)))
      .orderBy(desc(chatRooms.createdAt))
      .limit(100);

    return NextResponse.json({
      ok: true,
      rooms: rows.map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind,
        createdAt: r.createdAt.getTime(),
        expiresAt: r.expiresAt.getTime(),
      })),
    });
  } catch (error) {
    console.error("[GET /api/chat/rooms]", error);
    return jsonError("Failed to load rooms", 500);
  }
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const limited = checkRateLimit({
      bucket: "chat-rooms:post",
      key: clientIp,
      limit: 15,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid room details";
      return jsonError(firstIssue, 400);
    }

    const db = getDb();
    const now = new Date();
    const { kind, name, password } = parsed.data;

    // Prevent duplicate active room names within the same kind (case-insensitive)
    const [existing] = await db
      .select({ id: chatRooms.id })
      .from(chatRooms)
      .where(
        and(
          eq(chatRooms.kind, kind),
          gt(chatRooms.expiresAt, now),
          ilike(chatRooms.name, name),
        ),
      )
      .limit(1);

    if (existing) {
      return jsonError(
        "This room name is already taken. Try a different room name.",
        409,
      );
    }

    // Chat rooms reset nightly at 12:00 AM UTC; file/text share rooms last 30 days.
    const expiresAt = kind === "share" ? getExpiresAt(now.getTime()) : getChatExpiresAt(now);
    const passwordHash = hashRoomPassword(password);

    const [created] = await db
      .insert(chatRooms)
      .values({
        name,
        kind,
        passwordHash,
        expiresAt,
      })
      .returning({
        id: chatRooms.id,
        name: chatRooms.name,
        kind: chatRooms.kind,
        createdAt: chatRooms.createdAt,
        expiresAt: chatRooms.expiresAt,
      });

    const response = NextResponse.json(
      {
        ok: true,
        room: {
          id: created.id,
          name: created.name,
          kind: created.kind,
          createdAt: created.createdAt.getTime(),
          expiresAt: created.expiresAt.getTime(),
        },
      },
      { status: 201 },
    );

    // Creator automatically gets access cookie for their room
    grantRoomAccessCookie(response, request, created.id);
    return response;
  } catch (error) {
    console.error("[POST /api/chat/rooms]", error);
    return jsonError("Failed to create room", 500);
  }
}
