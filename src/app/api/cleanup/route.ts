import { connection, NextResponse } from "next/server";
import { lte } from "drizzle-orm";
import { getDb } from "@/db";
import { chatMessages, sharedFiles, sharedTexts } from "@/db/schema";
import { deleteBlobUrls } from "@/lib/server/blob";
import { jsonError } from "@/lib/server/request";

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  // Fail closed in production if CRON_SECRET is missing; require exact Bearer token when set.
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${secret}`;
}

async function runCleanup() {
  try {
    const db = getDb();
    const now = new Date();

    const [deletedTexts, deletedFiles, deletedChats] = await Promise.all([
      db
        .delete(sharedTexts)
        .where(lte(sharedTexts.expiresAt, now))
        .returning({ id: sharedTexts.id }),
      db
        .delete(sharedFiles)
        .where(lte(sharedFiles.expiresAt, now))
        .returning({ id: sharedFiles.id, storageKey: sharedFiles.storageKey }),
      db
        .delete(chatMessages)
        .where(lte(chatMessages.expiresAt, now))
        .returning({ id: chatMessages.id, audioUrl: chatMessages.audioUrl }),
    ]);

    const blobUrls = [
      ...deletedFiles
        .map((row) => row.storageKey)
        .filter((key) => key.startsWith("https://")),
      ...deletedChats
        .map((row) => row.audioUrl)
        .filter((url): url is string => Boolean(url && url.startsWith("https://"))),
    ];

    if (blobUrls.length > 0) {
      try {
        await deleteBlobUrls(blobUrls);
      } catch (blobError) {
        console.error("[/api/cleanup] Blob cleanup warning:", blobError);
      }
    }

    return NextResponse.json({
      ok: true,
      deletedTexts: deletedTexts.length,
      deletedFiles: deletedFiles.length,
      deletedChats: deletedChats.length,
      cleanedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("[/api/cleanup]", error);
    return jsonError("Cleanup failed", 500);
  }
}

/**
 * Deletes all expired texts (30d), files (30d), and chat messages (daily 12:00 AM UTC),
 * plus their Vercel Blob objects. Protected by `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  await connection();
  if (!isAuthorizedCron(request)) {
    return jsonError("Unauthorized", 401);
  }
  return runCleanup();
}

export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return jsonError("Unauthorized", 401);
  }
  return runCleanup();
}
