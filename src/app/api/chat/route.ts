import { connection, NextResponse } from "next/server";
import { and, asc, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { chatMessages, type ChatMessageRow } from "@/db/schema";
import { BlobConfigError, uploadFileToBlob } from "@/lib/server/blob";
import { getExpiresAt, jsonError } from "@/lib/server/request";

const createChatTextSchema = z.object({
  senderId: z.string().trim().min(4).max(80),
  senderName: z.string().trim().min(1).max(32),
  content: z.string().trim().min(1, "Message cannot be empty").max(4000),
});

function serializeChatRow(row: ChatMessageRow) {
  return {
    id: row.id,
    senderId: row.senderId,
    senderName: row.senderName,
    kind: row.kind === "voice" ? "voice" : "text",
    content: row.content,
    audioUrl: row.audioUrl,
    audioDurationMs: row.audioDurationMs,
    createdAt: row.createdAt.getTime(),
    expiresAt: row.expiresAt.getTime(),
  };
}

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const afterParam = url.searchParams.get("after");
    const limitParam = Number(url.searchParams.get("limit") ?? 150);
    const limit = Number.isFinite(limitParam)
      ? Math.min(200, Math.max(1, Math.floor(limitParam)))
      : 150;

    const now = new Date();
    const conditions = [gt(chatMessages.expiresAt, now)];

    if (afterParam) {
      const afterMs = Number(afterParam);
      if (Number.isFinite(afterMs) && afterMs > 0) {
        conditions.push(gt(chatMessages.createdAt, new Date(afterMs)));
      }
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(chatMessages)
      .where(and(...conditions))
      .orderBy(asc(chatMessages.createdAt))
      .limit(limit);

    return NextResponse.json({
      ok: true,
      items: rows.map(serializeChatRow),
      serverTime: now.getTime(),
    });
  } catch (error) {
    console.error("[GET /api/chat]", error);
    return jsonError("Failed to load chat messages", 500);
  }
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const db = getDb();
    const expiresAt = getExpiresAt();

    // 1. Voice note upload via multipart/form-data -> Vercel Blob
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const audio = formData.get("audio");
      const senderId = String(formData.get("senderId") ?? "").trim();
      const senderName = String(formData.get("senderName") ?? "Guest").trim().slice(0, 32) || "Guest";
      const durationMsRaw = Number(formData.get("durationMs") ?? 0);
      const audioDurationMs =
        Number.isFinite(durationMsRaw) && durationMsRaw > 0
          ? Math.round(durationMsRaw)
          : null;

      if (senderId.length < 4 || senderId.length > 80) {
        return jsonError("Invalid senderId", 400);
      }
      if (!(audio instanceof File) || audio.size === 0) {
        return jsonError("Missing non-empty 'audio' file", 400);
      }

      const uploaded = await uploadFileToBlob(audio);

      const [created] = await db
        .insert(chatMessages)
        .values({
          senderId,
          senderName,
          kind: "voice",
          content: "Voice note",
          audioUrl: uploaded.url,
          audioDurationMs,
          expiresAt,
        })
        .returning();

      return NextResponse.json(
        { ok: true, item: serializeChatRow(created) },
        { status: 201 },
      );
    }

    // 2. Text message via JSON
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = createChatTextSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid message", 400, parsed.error.flatten());
    }

    const [created] = await db
      .insert(chatMessages)
      .values({
        senderId: parsed.data.senderId,
        senderName: parsed.data.senderName,
        kind: "text",
        content: parsed.data.content,
        expiresAt,
      })
      .returning();

    return NextResponse.json(
      { ok: true, item: serializeChatRow(created) },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof BlobConfigError) {
      return jsonError(error.message, 503);
    }
    console.error("[POST /api/chat]", error);
    return jsonError("Failed to send message", 500);
  }
}
