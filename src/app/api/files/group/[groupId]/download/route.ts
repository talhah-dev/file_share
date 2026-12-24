import { connection, NextResponse } from "next/server";
import { and, eq, gt, or } from "drizzle-orm";
import { zipSync } from "fflate";
import { getDb } from "@/db";
import { sharedFiles } from "@/db/schema";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";

type RouteContext = { params: Promise<{ groupId: string }> };

function sanitizeZipFilename(raw: string): string {
  return (
    raw
      .replace(/[\r\n"/\\:*?<>|]+/g, "-")
      .trim()
      .slice(0, 80) || "filzo-files"
  );
}

export async function GET(request: Request, context: RouteContext) {
  await connection();

  try {
    const { groupId } = await context.params;
    if (!isUuid(groupId)) return jsonError("Invalid group ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const rows = await db
      .select({
        id: sharedFiles.id,
        name: sharedFiles.name,
        groupLabel: sharedFiles.groupLabel,
        sameIpOnly: sharedFiles.sameIpOnly,
        storageKey: sharedFiles.storageKey,
      })
      .from(sharedFiles)
      .where(
        and(
          eq(sharedFiles.groupId, groupId),
          gt(sharedFiles.expiresAt, new Date()),
          or(eq(sharedFiles.sameIpOnly, false), eq(sharedFiles.senderIp, clientIp)),
        ),
      );

    if (rows.length === 0) return jsonError("File group not found", 404);

    const archiveEntries: Record<string, Uint8Array> = {};
    const usedNames = new Map<string, number>();

    await Promise.all(
      rows.map(async (row) => {
        if (!row.storageKey.startsWith("https://")) return;
        const upstream = await fetch(row.storageKey);
        if (!upstream.ok) return;
        const buf = new Uint8Array(await upstream.arrayBuffer());

        const baseName = row.name.replace(/[/\\]+/g, "_") || `file-${row.id.slice(0, 8)}`;
        const seenCount = usedNames.get(baseName) ?? 0;
        usedNames.set(baseName, seenCount + 1);

        let entryName = baseName;
        if (seenCount > 0) {
          const dotIdx = baseName.lastIndexOf(".");
          entryName =
            dotIdx > 0
              ? `${baseName.slice(0, dotIdx)}-${seenCount}${baseName.slice(dotIdx)}`
              : `${baseName}-${seenCount}`;
        }

        archiveEntries[entryName] = buf;
      }),
    );

    if (Object.keys(archiveEntries).length === 0) {
      return jsonError("Files unavailable", 502);
    }

    const zipped = zipSync(archiveEntries, { level: 0 });
    const zipLabel = sanitizeZipFilename(rows[0].groupLabel || `filzo-${rows.length}-files`);
    const hasPrivate = rows.some((r) => r.sameIpOnly);

    return new NextResponse(Buffer.from(zipped), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipLabel}.zip"`,
        "Cache-Control": hasPrivate ? "private, no-store" : "private, max-age=60",
      },
    });
  } catch (error) {
    console.error("[GET /api/files/group/[groupId]/download]", error);
    return jsonError("Failed to create ZIP download", 500);
  }
}
