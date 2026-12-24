import { connection, NextResponse } from "next/server";
import { and, desc, ilike, or } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedFiles, sharedTexts } from "@/db/schema";
import {
  fileVisibilityWhere,
  serializeFileRow,
  serializeTextRow,
  textVisibilityWhere,
} from "@/lib/server/queries";
import { hasRoomAccess } from "@/lib/server/chat-rooms";
import { getClientIp, jsonError } from "@/lib/server/request";
import { searchQuerySchema } from "@/lib/server/validators";

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const parsed = searchQuerySchema.safeParse({
      q: url.searchParams.get("q") ?? undefined,
      type: url.searchParams.get("type") ?? undefined,
      scope: url.searchParams.get("scope") ?? undefined,
      room: url.searchParams.get("room") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return jsonError("Invalid search parameters", 400, parsed.error.flatten());
    }

    const { q, type, scope, room, limit } = parsed.data;
    if (room && !hasRoomAccess(request, room)) {
      return jsonError("Enter room password to search this room", 403);
    }
    const clientIp = getClientIp(request);
    const db = getDb();
    const pattern = `%${q}%`;

    const [textRows, fileRows] = await Promise.all([
      type === "file"
        ? Promise.resolve([])
        : db
            .select()
            .from(sharedTexts)
            .where(and(textVisibilityWhere(clientIp, scope, room), ilike(sharedTexts.content, pattern)))
            .orderBy(desc(sharedTexts.pinned), desc(sharedTexts.createdAt))
            .limit(limit),
      type === "text"
        ? Promise.resolve([])
        : db
            .select()
            .from(sharedFiles)
            .where(
              and(
                fileVisibilityWhere(clientIp, scope, room),
                or(
                  ilike(sharedFiles.name, pattern),
                  ilike(sharedFiles.extension, pattern),
                ),
              ),
            )
            .orderBy(desc(sharedFiles.pinned), desc(sharedFiles.createdAt))
            .limit(limit),
    ]);

    return NextResponse.json({
      ok: true,
      query: q,
      type,
      scope,
      texts: textRows.map(serializeTextRow),
      files: fileRows.map(serializeFileRow),
    });
  } catch (error) {
    console.error("[GET /api/search]", error);
    return jsonError("Search failed", 500);
  }
}
