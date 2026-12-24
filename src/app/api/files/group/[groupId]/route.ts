import { NextResponse } from "next/server";
import { and, eq, gt, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sharedFiles } from "@/db/schema";
import { deleteBlobUrls } from "@/lib/server/blob";
import { serializeFileRow } from "@/lib/server/queries";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ groupId: string }> };

const patchGroupSchema = z
  .object({
    pinned: z.boolean().optional(),
    groupLabel: z.string().trim().min(1).max(80).optional(),
  })
  .refine((d) => d.pinned !== undefined || d.groupLabel !== undefined, {
    message: "Provide pinned or groupLabel",
  });

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { groupId } = await context.params;
    if (!isUuid(groupId)) return jsonError("Invalid group ID", 400);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = patchGroupSchema.safeParse(body);
    if (!parsed.success) return jsonError("Invalid request body", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const updated = await db
      .update(sharedFiles)
      .set({
        ...(parsed.data.pinned !== undefined ? { pinned: parsed.data.pinned } : {}),
        ...(parsed.data.groupLabel !== undefined ? { groupLabel: parsed.data.groupLabel } : {}),
      })
      .where(
        and(
          eq(sharedFiles.groupId, groupId),
          gt(sharedFiles.expiresAt, new Date()),
          or(eq(sharedFiles.sameIpOnly, false), eq(sharedFiles.senderIp, clientIp)),
        ),
      )
      .returning();

    if (updated.length === 0) return jsonError("Group not found", 404);

    return NextResponse.json({
      ok: true,
      items: updated.map(serializeFileRow),
    });
  } catch (error) {
    console.error("[PATCH /api/files/group/[groupId]]", error);
    return jsonError("Failed to update file group", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { groupId } = await context.params;
    if (!isUuid(groupId)) return jsonError("Invalid group ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const deleted = await db
      .delete(sharedFiles)
      .where(
        and(
          eq(sharedFiles.groupId, groupId),
          gt(sharedFiles.expiresAt, new Date()),
          or(eq(sharedFiles.sameIpOnly, false), eq(sharedFiles.senderIp, clientIp)),
        ),
      )
      .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey });

    if (deleted.length === 0) return jsonError("Group not found", 404);

    const blobUrls = deleted
      .map((r) => r.storageKey)
      .filter((key) => key.startsWith("https://"));
    if (blobUrls.length > 0) {
      try {
        await deleteBlobUrls(blobUrls);
      } catch (blobError) {
        console.error("[DELETE /api/files/group/[groupId]] Blob cleanup warn:", blobError);
      }
    }

    return NextResponse.json({
      ok: true,
      groupId,
      deletedIds: deleted.map((r) => r.id),
    });
  } catch (error) {
    console.error("[DELETE /api/files/group/[groupId]]", error);
    return jsonError("Failed to delete file group", 500);
  }
}
