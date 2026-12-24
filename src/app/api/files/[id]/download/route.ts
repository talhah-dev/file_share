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

    const url = new URL(request.url);
    const inline = url.searchParams.get("inline") === "1";
    const proxy = url.searchParams.get("proxy") === "1";

    const clientIp = getClientIp(request);
    const db = getDb();

    const [row] = await db
      .select({
        id: sharedFiles.id,
        name: sharedFiles.name,
        mimeType: sharedFiles.mimeType,
        sameIpOnly: sharedFiles.sameIpOnly,
        storageKey: sharedFiles.storageKey,
      })
      .from(sharedFiles)
      .where(and(eq(sharedFiles.id, id), fileVisibilityWhere(clientIp, "all")))
      .limit(1);

    if (!row) return jsonError("File not found", 404);

    if (!row.storageKey.startsWith("https://")) {
      return jsonError("File storage URL is invalid", 422);
    }

    // Stream bytes through the server when Same-IP (privacy: never expose raw Blob URL)
    // or when ?proxy=1 is requested (same-origin CORS-safe fetch for clipboard copy).
    if (row.sameIpOnly || proxy) {
      const upstream = await fetch(row.storageKey);
      if (!upstream.ok || !upstream.body) {
        return jsonError("File unavailable", 502);
      }

      const safeName = row.name.replace(/[\r\n"]/g, "_");
      const disposition = inline || proxy
        ? `inline; filename="${safeName}"`
        : `attachment; filename="${safeName}"`;

      return new NextResponse(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": row.mimeType || "application/octet-stream",
          "Content-Disposition": disposition,
          "Cache-Control": row.sameIpOnly ? "private, no-store" : "private, max-age=300",
        },
      });
    }

    const downloadUrl = buildBlobDownloadUrl(row.storageKey);
    return NextResponse.redirect(downloadUrl, { status: 302 });
  } catch (error) {
    console.error("[GET /api/files/[id]/download]", error);
    return jsonError("Failed to prepare download", 500);
  }
}
