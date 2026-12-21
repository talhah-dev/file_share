import { connection, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedFiles } from "@/db/schema";
import { deleteBlobUrls } from "@/lib/server/blob";
import { fileVisibilityWhere, serializeFileRow } from "@/lib/server/queries";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";
import { patchItemSchema } from "@/lib/server/validators";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  await connection();

  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid file ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const [row] = await db
      .select()
      .from(sharedFiles)
      .where(and(eq(sharedFiles.id, id), fileVisibilityWhere(clientIp, "all")))
      .limit(1);

    if (!row) return jsonError("File not found", 404);

    return NextResponse.json({ ok: true, item: serializeFileRow(row) });
  } catch (error) {
    console.error("[GET /api/files/[id]]", error);
    return jsonError("Failed to fetch file", 500);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid file ID", 400);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = patchItemSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid request body", 400, parsed.error.flatten());
    }

    const clientIp = getClientIp(request);
    const db = getDb();

    const updates: Partial<typeof sharedFiles.$inferInsert> = {};
    if (parsed.data.pinned !== undefined) updates.pinned = parsed.data.pinned;
    if (parsed.data.sameIpOnly !== undefined) updates.sameIpOnly = parsed.data.sameIpOnly;

    const [updated] = await db
      .update(sharedFiles)
      .set(updates)
      .where(and(eq(sharedFiles.id, id), fileVisibilityWhere(clientIp, "all")))
      .returning();

    if (!updated) return jsonError("File not found", 404);

    return NextResponse.json({ ok: true, item: serializeFileRow(updated) });
  } catch (error) {
    console.error("[PATCH /api/files/[id]]", error);
    return jsonError("Failed to update file", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid file ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const [deleted] = await db
      .delete(sharedFiles)
      .where(and(eq(sharedFiles.id, id), fileVisibilityWhere(clientIp, "all")))
      .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey });

    if (!deleted) return jsonError("File not found", 404);

    if (deleted.storageKey.startsWith("https://")) {
      try {
        await deleteBlobUrls([deleted.storageKey]);
      } catch (blobError) {
        console.error("[DELETE /api/files/[id]] Blob cleanup warning:", blobError);
      }
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("[DELETE /api/files/[id]]", error);
    return jsonError("Failed to delete file", 500);
  }
}
