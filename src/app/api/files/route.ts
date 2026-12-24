import { connection, NextResponse } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedFiles } from "@/db/schema";
import { getFileCategory, getFileExtension } from "@/lib/filzo-utils";
import {
  BlobConfigError,
  deleteBlobUrls,
  uploadFileToBlob,
} from "@/lib/server/blob";
import { hasRoomAccess } from "@/lib/server/chat-rooms";
import { fileVisibilityWhere, serializeFileRow } from "@/lib/server/queries";
import { getClientIp, getExpiresAt, isUuid, jsonError } from "@/lib/server/request";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import {
  createFileMetadataSchema,
  listFilesQuerySchema,
  normalizeRoomCode,
  scopeSchema,
} from "@/lib/server/validators";

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const parsed = listFilesQuerySchema.safeParse({
      scope: url.searchParams.get("scope") ?? undefined,
      room: url.searchParams.get("room") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    if (!parsed.success) {
      return jsonError("Invalid query parameters", 400, parsed.error.flatten());
    }

    const { scope, room, category, q, limit, offset } = parsed.data;
    if (room && !hasRoomAccess(request, room)) {
      return jsonError("Enter room password to view files", 403);
    }
    const clientIp = getClientIp(request);
    const db = getDb();

    const conditions = [fileVisibilityWhere(clientIp, scope, room)];
    if (category) conditions.push(eq(sharedFiles.category, category));
    if (q) {
      conditions.push(
        or(
          ilike(sharedFiles.name, `%${q}%`),
          ilike(sharedFiles.extension, `%${q}%`),
        )!,
      );
    }
    const whereClause = and(...conditions)!;

    const [rows, countRows] = await Promise.all([
      db
        .select()
        .from(sharedFiles)
        .where(whereClause)
        .orderBy(desc(sharedFiles.pinned), desc(sharedFiles.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(sharedFiles)
        .where(whereClause),
    ]);

    return NextResponse.json({
      ok: true,
      items: rows.map(serializeFileRow),
      total: countRows[0]?.count ?? 0,
      clientIp,
      scope,
      room,
    });
  } catch (error) {
    console.error("[GET /api/files]", error);
    return jsonError("Failed to fetch shared files", 500);
  }
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const clientIp = getClientIp(request);
    const limited = await checkRateLimitAsync({
      bucket: "files:post",
      key: clientIp,
      limit: 20,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const db = getDb();
    const expiresAt = getExpiresAt();

    // 1. Multipart server upload directly to Vercel Blob
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const entry = formData.get("file");

      if (!(entry instanceof File) || entry.size === 0) {
        return jsonError("Missing non-empty 'file' field in multipart form data", 400);
      }

      const sameIpRaw = formData.get("sameIpOnly");
      const sameIpOnly = sameIpRaw === "true" || sameIpRaw === "1";
      const roomCode = normalizeRoomCode(String(formData.get("roomCode") ?? ""));
      if (roomCode && !hasRoomAccess(request, roomCode)) {
        return jsonError("Room access denied", 403);
      }
      const groupIdRaw = String(formData.get("groupId") ?? "").trim();
      const groupId = groupIdRaw && isUuid(groupIdRaw) ? groupIdRaw : null;
      const groupLabelRaw = String(formData.get("groupLabel") ?? "").trim();
      const groupLabel = groupLabelRaw ? groupLabelRaw.slice(0, 80) : null;

      const uploaded = await uploadFileToBlob(entry);
      const extension = getFileExtension(entry.name);
      const category = getFileCategory(entry.name, uploaded.contentType);

      const [created] = await db
        .insert(sharedFiles)
        .values({
          name: entry.name,
          size: entry.size,
          mimeType: uploaded.contentType,
          extension,
          category,
          storageKey: uploaded.url,
          sameIpOnly,
          roomCode,
          groupId,
          groupLabel,
          senderIp: clientIp,
          expiresAt,
        })
        .returning();

      return NextResponse.json(
        { ok: true, item: serializeFileRow(created) },
        { status: 201 },
      );
    }

    // 2. JSON metadata save after direct browser-to-Vercel-Blob upload
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Expected multipart/form-data or valid JSON body", 400);
    }

    const parsed = createFileMetadataSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid file metadata", 400, parsed.error.flatten());
    }

    if (parsed.data.roomCode && !hasRoomAccess(request, parsed.data.roomCode)) {
      return jsonError("Room access denied", 403);
    }

    const extension = getFileExtension(parsed.data.name);
    const category = getFileCategory(parsed.data.name, parsed.data.mimeType);

    const [created] = await db
      .insert(sharedFiles)
      .values({
        name: parsed.data.name,
        size: parsed.data.size,
        mimeType: parsed.data.mimeType,
        extension,
        category,
        storageKey: parsed.data.storageKey,
        sameIpOnly: parsed.data.sameIpOnly,
        roomCode: parsed.data.roomCode,
        groupId: parsed.data.groupId ?? null,
        groupLabel: parsed.data.groupLabel ? parsed.data.groupLabel.slice(0, 80) : null,
        senderIp: clientIp,
        expiresAt,
      })
      .returning();

    return NextResponse.json(
      { ok: true, item: serializeFileRow(created) },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof BlobConfigError) {
      return jsonError(error.message, 503);
    }
    console.error("[POST /api/files]", error);
    return jsonError("Failed to save file", 500);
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
    const room = normalizeRoomCode(url.searchParams.get("room"));
    if (room && !hasRoomAccess(request, room)) {
      return jsonError("Room access denied", 403);
    }
    const db = getDb();
    const whereClause = fileVisibilityWhere(clientIp, scopeParsed.data, room);

    const deleted = await db
      .delete(sharedFiles)
      .where(whereClause)
      .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey });

    // Best-effort cleanup of deleted objects from Vercel Blob
    const blobUrls = deleted
      .map((row) => row.storageKey)
      .filter((key) => key.startsWith("https://"));
    if (blobUrls.length > 0) {
      try {
        await deleteBlobUrls(blobUrls);
      } catch (blobError) {
        console.error("[DELETE /api/files] Blob cleanup warning:", blobError);
      }
    }

    return NextResponse.json({
      ok: true,
      deletedCount: deleted.length,
    });
  } catch (error) {
    console.error("[DELETE /api/files]", error);
    return jsonError("Failed to delete shared files", 500);
  }
}
