import { connection, NextResponse } from "next/server";
import { and, desc, ilike, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedTexts } from "@/db/schema";
import { hasRoomAccess } from "@/lib/server/chat-rooms";
import { getClientIp, getExpiresAt, jsonError } from "@/lib/server/request";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { serializeTextRow, textVisibilityWhere } from "@/lib/server/queries";
import {
  createTextSchema,
  listTextsQuerySchema,
  scopeSchema,
} from "@/lib/server/validators";

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const parsed = listTextsQuerySchema.safeParse({
      scope: url.searchParams.get("scope") ?? undefined,
      room: url.searchParams.get("room") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    if (!parsed.success) {
      return jsonError("Invalid query parameters", 400, parsed.error.flatten());
    }

    const { scope, room, q, limit, offset } = parsed.data;
    if (room && !hasRoomAccess(request, room)) {
      return jsonError("Enter room password to view items", 403);
    }
    const clientIp = getClientIp(request);
    const db = getDb();

    const baseWhere = textVisibilityWhere(clientIp, scope, room);
    const whereClause = q
      ? and(baseWhere, ilike(sharedTexts.content, `%${q}%`))!
      : baseWhere;

    const [rows, countRows] = await Promise.all([
      db
        .select()
        .from(sharedTexts)
        .where(whereClause)
        .orderBy(desc(sharedTexts.pinned), desc(sharedTexts.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(sharedTexts)
        .where(whereClause),
    ]);

    return NextResponse.json({
      ok: true,
      items: rows.map(serializeTextRow),
      total: countRows[0]?.count ?? 0,
      clientIp,
      scope,
      room,
    });
  } catch (error) {
    console.error("[GET /api/texts]", error);
    return jsonError("Failed to fetch shared texts", 500);
  }
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const limited = await checkRateLimitAsync({
      bucket: "texts:post",
      key: clientIp,
      limit: 30,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = createTextSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid request body", 400, parsed.error.flatten());
    }

    if (parsed.data.roomCode && !hasRoomAccess(request, parsed.data.roomCode)) {
      return jsonError("Room access denied", 403);
    }

    const db = getDb();
    const expiresAt = getExpiresAt();

    const [created] = await db
      .insert(sharedTexts)
      .values({
        content: parsed.data.content,
        sameIpOnly: parsed.data.sameIpOnly,
        roomCode: parsed.data.roomCode,
        senderIp: clientIp,
        expiresAt,
      })
      .returning();

    return NextResponse.json(
      { ok: true, item: serializeTextRow(created) },
      { status: 201 },
    );
  } catch (error) {
    console.error("[POST /api/texts]", error);
    return jsonError("Failed to create shared text", 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const scopeParsed = scopeSchema.safeParse(
      url.searchParams.get("scope") ?? undefined,
    );
    if (!scopeParsed.success) {
      return jsonError("Invalid scope parameter", 400);
    }

    const clientIp = getClientIp(request);
    const room = url.searchParams.get("room")?.trim().toLowerCase() || null;
    if (room && !hasRoomAccess(request, room)) {
      return jsonError("Room access denied", 403);
    }
    const db = getDb();
    const whereClause = textVisibilityWhere(clientIp, scopeParsed.data, room);

    const deleted = await db
      .delete(sharedTexts)
      .where(whereClause)
      .returning({ id: sharedTexts.id });

    return NextResponse.json({
      ok: true,
      deletedCount: deleted.length,
    });
  } catch (error) {
    console.error("[DELETE /api/texts]", error);
    return jsonError("Failed to delete shared texts", 500);
  }
}
