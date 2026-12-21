import { connection, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedFiles } from "@/db/schema";
import { buildBlobDownloadUrl } from "@/lib/server/blob";
import { fileVisibilityWhere } from "@/lib/server/queries";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  await connection();

  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid file ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const [row] = await db
      .select({
        id: sharedFiles.id,
        storageKey: sharedFiles.storageKey,
      })
      .from(sharedFiles)
      .where(and(eq(sharedFiles.id, id), fileVisibilityWhere(clientIp, "all")))
      .limit(1);

    if (!row) return jsonError("File not found", 404);

    if (!row.storageKey.startsWith("https://")) {
      return jsonError("File storage URL is invalid", 422);
    }

    const downloadUrl = buildBlobDownloadUrl(row.storageKey);
    return NextResponse.redirect(downloadUrl, { status: 302 });
  } catch (error) {
    console.error("[GET /api/files/[id]/download]", error);
    return jsonError("Failed to prepare download", 500);
  }
}
