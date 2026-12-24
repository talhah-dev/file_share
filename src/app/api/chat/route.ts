import { connection, NextResponse } from "next/server";
import {
  and,
  asc,
  between,
  eq,
  gt,
  inArray,
  isNotNull,
  lte,
  ne,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  chatMessageReactions,
  chatMessages,
  chatRoomReads,
  type ChatMessageRow,
} from "@/db/schema";
import type { ChatReactionSummary } from "@/lib/chat-reactions";
import {
  DEFAULT_NEARBY_RADIUS,
  getBoundingBox,
  haversineDistanceMeters,
  isValidCoords,
  MAX_NEARBY_RADIUS,
  MIN_NEARBY_RADIUS,
  roundCoord,
  type ChatScope,
} from "@/lib/geo";
import { BlobConfigError, deleteBlobUrls, uploadFileToBlob } from "@/lib/server/blob";
import { hasRoomAccess } from "@/lib/server/chat-rooms";
import {
  attachChatSessionCookie,
  resolveOrCreateChatSenderId,
} from "@/lib/server/chat-session";
import {
  getActiveTypersAsync,
  getChatRoomKey,
  recordPresenceAsync,
  setTypingStatus,
} from "@/lib/server/chat-typing";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { getChatExpiresAt, getClientIp, isUuid, jsonError } from "@/lib/server/request";

let lastChatPruneMs = 0;

const chatScopeSchema = z.enum(["global", "same-ip", "nearby", "private"]).default("global");

const createChatTextSchema = z.object({
  senderId: z.string().trim().min(4).max(80),
  senderName: z.string().trim().min(1).max(32),
  content: z.string().trim().min(1, "Message cannot be empty").max(4000),
  scope: chatScopeSchema,
  roomId: z.string().uuid().optional().nullable(),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  replyToId: z.string().uuid().optional().nullable(),
  replyToSender: z.string().trim().max(32).optional().nullable(),
  replyToPreview: z.string().trim().max(160).optional().nullable(),
});

function serializeChatRow(
  row: ChatMessageRow,
  distanceM?: number | null,
  reactions: ChatReactionSummary[] = [],
  readByOthers = false,
) {
  return {
    id: row.id,
    senderId: row.senderId,
    senderName: row.senderName,
    kind: row.kind === "voice" ? "voice" : "text",
    content: row.content,
    audioUrl: row.audioUrl,
    audioDurationMs: row.audioDurationMs,
    scope: (row.scope as ChatScope) || "global",
    distanceM: distanceM !== undefined ? distanceM : null,
    replyToId: row.replyToId ?? null,
    replyToSender: row.replyToSender ?? null,
    replyToPreview: row.replyToPreview ?? null,
    reactions,
    readByOthers,
    createdAt: row.createdAt.getTime(),
    expiresAt: row.expiresAt.getTime(),
  };
}

export async function GET(request: Request) {
  await connection();

  try {
    const url = new URL(request.url);
    const scopeParsed = chatScopeSchema.safeParse(url.searchParams.get("scope") ?? undefined);
    if (!scopeParsed.success) {
      return jsonError("Invalid scope", 400);
    }
    const scope = scopeParsed.data;

    const afterParam = url.searchParams.get("after");
    const limitParam = Number(url.searchParams.get("limit") ?? 150);
    const limit = Number.isFinite(limitParam)
      ? Math.min(200, Math.max(1, Math.floor(limitParam)))
      : 150;

    const now = new Date();
    const clientIp = getClientIp(request);
    const conditions = [gt(chatMessages.expiresAt, now), eq(chatMessages.scope, scope)];

    if (afterParam) {
      const afterMs = Number(afterParam);
      if (Number.isFinite(afterMs) && afterMs > 0) {
        conditions.push(gt(chatMessages.createdAt, new Date(afterMs)));
      }
    }

    const roomIdParam = url.searchParams.get("roomId");
    if (scope === "private") {
      if (!roomIdParam || !isUuid(roomIdParam)) {
        return jsonError("Valid roomId is required for private room", 400);
      }
      if (!hasRoomAccess(request, roomIdParam)) {
        return jsonError("Enter room password to view messages", 403);
      }
      conditions.push(eq(chatMessages.roomId, roomIdParam));
    }

    if (scope === "same-ip") {
      conditions.push(eq(chatMessages.senderIp, clientIp));
    }

    let viewerLat = 0;
    let viewerLng = 0;
    let radiusMeters = DEFAULT_NEARBY_RADIUS;

    if (scope === "nearby") {
      const latRaw = url.searchParams.get("lat");
      const lngRaw = url.searchParams.get("lng");
      const radiusRaw = url.searchParams.get("radius");
      if (latRaw === null || lngRaw === null) {
        return jsonError("Location (lat, lng) is required for nearby chat", 400);
      }
      viewerLat = Number(latRaw);
      viewerLng = Number(lngRaw);
      if (!isValidCoords(viewerLat, viewerLng)) {
        return jsonError("Invalid coordinates", 400);
      }

      if (radiusRaw !== null) {
        const parsedRadius = Number(radiusRaw);
        if (
          !Number.isFinite(parsedRadius) ||
          parsedRadius < MIN_NEARBY_RADIUS ||
          parsedRadius > MAX_NEARBY_RADIUS
        ) {
          return jsonError(
            `Radius must be between ${MIN_NEARBY_RADIUS}m and ${MAX_NEARBY_RADIUS}m`,
            400,
          );
        }
        radiusMeters = Math.round(parsedRadius);
      }

      const box = getBoundingBox(viewerLat, viewerLng, radiusMeters);
      conditions.push(
        isNotNull(chatMessages.latitude),
        isNotNull(chatMessages.longitude),
        between(chatMessages.latitude, box.minLat, box.maxLat),
        between(chatMessages.longitude, box.minLng, box.maxLng),
      );
    }

    const db = getDb();

    // Auto-purge expired chat rows (and voice note blobs) at most once per minute
    // so 2s polling stays fast. Only touches `chat_messages`.
    if (now.getTime() - lastChatPruneMs >= 60_000) {
      lastChatPruneMs = now.getTime();
      const expiredChats = await db
        .delete(chatMessages)
        .where(lte(chatMessages.expiresAt, now))
        .returning({ audioUrl: chatMessages.audioUrl });
      if (expiredChats.length > 0) {
        const audioUrls = expiredChats
          .map((row) => row.audioUrl)
          .filter((u): u is string => Boolean(u && u.startsWith("https://")));
        if (audioUrls.length > 0) {
          deleteBlobUrls(audioUrls).catch((err) => {
            console.error("[GET /api/chat] Expired audio cleanup warning:", err);
          });
        }
      }
    }

    const rows = await db
      .select()
      .from(chatMessages)
      .where(and(...conditions))
      .orderBy(asc(chatMessages.createdAt))
      .limit(limit);

    const session = resolveOrCreateChatSenderId(request);
    const viewerSenderId = session.senderId;
    const roomKey = getChatRoomKey(scope, clientIp, scope === "private" ? roomIdParam : null);

    // Record presence heartbeat (reuses the 2s poll, zero extra requests; Redis-ready)
    const onlineCount = await recordPresenceAsync({
      scope,
      clientIp,
      roomId: scope === "private" ? roomIdParam : null,
      senderId: viewerSenderId,
    });

    // Upsert caller's read receipt & fetch highest read timestamp from any other participant
    let otherMaxReadAtMs = 0;
    if (viewerSenderId) {
      await db
        .insert(chatRoomReads)
        .values({ roomKey, senderId: viewerSenderId, lastReadAt: now })
        .onConflictDoUpdate({
          target: [chatRoomReads.roomKey, chatRoomReads.senderId],
          set: { lastReadAt: now },
        });
      const [maxRow] = await db
        .select({
          maxReadAt: sql<string | null>`max(${chatRoomReads.lastReadAt})`,
        })
        .from(chatRoomReads)
        .where(
          and(
            eq(chatRoomReads.roomKey, roomKey),
            ne(chatRoomReads.senderId, viewerSenderId),
          ),
        );
      if (maxRow?.maxReadAt) {
        otherMaxReadAtMs = new Date(maxRow.maxReadAt).getTime();
      }
    }

    // Batch-fetch reactions for all returned messages in one query
    const visibleRows =
      scope === "nearby"
        ? rows.flatMap((row) => {
            if (row.latitude === null || row.longitude === null) return [];
            const dist = haversineDistanceMeters(
              viewerLat,
              viewerLng,
              row.latitude,
              row.longitude,
            );
            if (dist > radiusMeters) return [];
            return [{ row, dist: Math.round(dist) }];
          })
        : rows.map((row) => ({ row, dist: null as number | null }));

    const reactionMap = new Map<string, ChatReactionSummary[]>();
    const messageIds = visibleRows.map((entry) => entry.row.id);
    if (messageIds.length > 0) {
      const rxRows = await db
        .select({
          messageId: chatMessageReactions.messageId,
          emoji: chatMessageReactions.emoji,
          senderId: chatMessageReactions.senderId,
        })
        .from(chatMessageReactions)
        .where(inArray(chatMessageReactions.messageId, messageIds));

      const grouped = new Map<
        string,
        Map<string, { count: number; reactedByMe: boolean }>
      >();
      for (const rx of rxRows) {
        let byEmoji = grouped.get(rx.messageId);
        if (!byEmoji) {
          byEmoji = new Map();
          grouped.set(rx.messageId, byEmoji);
        }
        const entry = byEmoji.get(rx.emoji) ?? { count: 0, reactedByMe: false };
        entry.count += 1;
        if (viewerSenderId && rx.senderId === viewerSenderId) {
          entry.reactedByMe = true;
        }
        byEmoji.set(rx.emoji, entry);
      }

      for (const [msgId, byEmoji] of grouped.entries()) {
        reactionMap.set(
          msgId,
          Array.from(byEmoji.entries()).map(([emoji, info]) => ({
            emoji,
            count: info.count,
            reactedByMe: info.reactedByMe,
          })),
        );
      }
    }

    const items = visibleRows.map(({ row, dist }) => {
      const isMine = Boolean(viewerSenderId && row.senderId === viewerSenderId);
      const readByOthers = isMine && otherMaxReadAtMs >= row.createdAt.getTime();
      return serializeChatRow(
        row,
        dist,
        reactionMap.get(row.id) ?? [],
        readByOthers,
      );
    });

    const typing = await getActiveTypersAsync({
      scope,
      clientIp,
      roomId: scope === "private" ? roomIdParam : null,
      excludeSenderId: viewerSenderId,
    });

    const response = NextResponse.json({
      ok: true,
      scope,
      items,
      typing,
      onlineCount,
      viewerId: viewerSenderId,
      serverTime: now.getTime(),
    });
    if (session.isNew) {
      attachChatSessionCookie(response, session.senderId);
    }
    return response;
  } catch (error) {
    console.error("[GET /api/chat]", error);
    return jsonError("Failed to load chat messages", 500);
  }
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const db = getDb();
    const clientIp = getClientIp(request);
    const limited = await checkRateLimitAsync({
      bucket: "chat:post",
      key: clientIp,
      limit: 40,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const session = resolveOrCreateChatSenderId(request);
    const expiresAt = getChatExpiresAt();

    // 1. Voice note upload via multipart/form-data -> Vercel Blob
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const audio = formData.get("audio");
      const senderId = String(formData.get("senderId") ?? "").trim();
      const senderName =
        String(formData.get("senderName") ?? "Guest").trim().slice(0, 32) || "Guest";
      const scopeParsed = chatScopeSchema.safeParse(formData.get("scope") ?? "global");
      if (!scopeParsed.success) return jsonError("Invalid scope", 400);
      const scope = scopeParsed.data;
      const roomIdRaw = String(formData.get("roomId") ?? "").trim() || null;

      if (scope === "private") {
        if (!roomIdRaw || !isUuid(roomIdRaw)) {
          return jsonError("Valid roomId is required", 400);
        }
        if (!hasRoomAccess(request, roomIdRaw)) {
          return jsonError("Room access denied", 403);
        }
      }

      const durationMsRaw = Number(formData.get("durationMs") ?? 0);
      const audioDurationMs =
        Number.isFinite(durationMsRaw) && durationMsRaw > 0
          ? Math.round(durationMsRaw)
          : null;

      let latitude: number | null = null;
      let longitude: number | null = null;
      if (scope === "nearby") {
        const lat = Number(formData.get("latitude"));
        const lng = Number(formData.get("longitude"));
        if (!isValidCoords(lat, lng)) {
          return jsonError("Valid location is required for nearby voice notes", 400);
        }
        latitude = roundCoord(lat);
        longitude = roundCoord(lng);
      }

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
          senderId: session.senderId,
          senderName,
          kind: "voice",
          content: "Voice note",
          audioUrl: uploaded.url,
          audioDurationMs,
          scope,
          roomId: scope === "private" ? roomIdRaw : null,
          senderIp: clientIp,
          latitude,
          longitude,
          expiresAt,
        })
        .returning();

      const voiceRes = NextResponse.json(
        { ok: true, item: serializeChatRow(created, scope === "nearby" ? 0 : null) },
        { status: 201 },
      );
      if (session.isNew) attachChatSessionCookie(voiceRes, session.senderId);
      return voiceRes;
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

    const { scope } = parsed.data;
    const roomId = scope === "private" ? parsed.data.roomId ?? null : null;

    if (scope === "private") {
      if (!roomId || !isUuid(roomId)) {
        return jsonError("Valid roomId is required", 400);
      }
      if (!hasRoomAccess(request, roomId)) {
        return jsonError("Room access denied", 403);
      }
    }

    let latitude: number | null = null;
    let longitude: number | null = null;

    if (scope === "nearby") {
      if (
        parsed.data.latitude === undefined ||
        parsed.data.longitude === undefined ||
        !isValidCoords(parsed.data.latitude, parsed.data.longitude)
      ) {
        return jsonError("Valid location is required for nearby chat", 400);
      }
      latitude = roundCoord(parsed.data.latitude);
      longitude = roundCoord(parsed.data.longitude);
    }

    const [created] = await db
      .insert(chatMessages)
      .values({
        senderId: session.senderId,
        senderName: parsed.data.senderName,
        kind: "text",
        content: parsed.data.content,
        scope,
        roomId,
        senderIp: clientIp,
        latitude,
        longitude,
        replyToId: parsed.data.replyToId ?? null,
        replyToSender: parsed.data.replyToSender ?? null,
        replyToPreview: parsed.data.replyToPreview ?? null,
        expiresAt,
      })
      .returning();

    // Clear typing indicator once the message is sent
    setTypingStatus({
      scope,
      clientIp,
      roomId,
      senderId: session.senderId,
      senderName: parsed.data.senderName,
      isTyping: false,
    });

    const textRes = NextResponse.json(
      { ok: true, item: serializeChatRow(created, scope === "nearby" ? 0 : null) },
      { status: 201 },
    );
    if (session.isNew) attachChatSessionCookie(textRes, session.senderId);
    return textRes;
  } catch (error) {
    if (error instanceof BlobConfigError) {
      return jsonError(error.message, 503);
    }
    console.error("[POST /api/chat]", error);
    return jsonError("Failed to send message", 500);
  }
}
