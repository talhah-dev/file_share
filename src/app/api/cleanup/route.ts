import { NextResponse } from "next/server";
import { lte } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedFiles, sharedTexts } from "@/db/schema";
import { deleteBlobUrls } from "@/lib/server/blob";
import { jsonError } from "@/lib/server/request";

/**
 * Deletes all expired texts and files (plus their Vercel Blob objects).
 * Can be called manually or wired to a scheduled cron trigger later.
 */
export async function POST() {
  try {
    const db = getDb();
    const now = new Date();

    const [deletedTexts, deletedFiles] = await Promise.all([
      db
        .delete(sharedTexts)
        .where(lte(sharedTexts.expiresAt, now))
        .returning({ id: sharedTexts.id }),
      db
        .delete(sharedFiles)
        .where(lte(sharedFiles.expiresAt, now))
        .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey }),
    ]);

    const blobUrls = deletedFiles
      .map((row) => row.storageKey)
      .filter((key) => key.startsWith("https://"));

    if (blobUrls.length > 0) {
      try {
        await deleteBlobUrls(blobUrls);
      } catch (blobError) {
        console.error("[POST /api/cleanup] Blob cleanup warning:", blobError);
      }
    }

    return NextResponse.json({
      ok: true,
      deletedTexts: deletedTexts.length,
      deletedFiles: deletedFiles.length,
      cleanedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("[POST /api/cleanup]", error);
    return jsonError("Cleanup failed", 500);
  }
}
