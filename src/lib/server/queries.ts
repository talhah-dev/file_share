import { and, eq, gt, isNull, or, type SQL } from "drizzle-orm";
import { sharedFiles, sharedTexts, type SharedFileRow, type SharedTextRow } from "@/db/schema";

export type VisibilityScope = "all" | "same-ip";

/**
 * Returns a Drizzle predicate that enforces:
 * 1. Item is not expired (`expires_at > now`)
 * 2. Matches exact `roomCode` (or `room_code IS NULL` for the default main lobby)
 * 3. When `scope === "same-ip"`, only items flagged `same_ip_only = true` with matching `sender_ip`.
 * 4. When `scope === "all"`, global items OR `same_ip_only` items matching `sender_ip`.
 */
export function textVisibilityWhere(
  clientIp: string,
  scope: VisibilityScope,
  roomCode: string | null = null,
  now = new Date(),
): SQL {
  const notExpired = gt(sharedTexts.expiresAt, now);
  const inRoom = roomCode
    ? eq(sharedTexts.roomCode, roomCode)
    : isNull(sharedTexts.roomCode);

  if (scope === "same-ip") {
    return and(
      notExpired,
      inRoom,
      eq(sharedTexts.sameIpOnly, true),
      eq(sharedTexts.senderIp, clientIp),
    )!;
  }
  return and(
    notExpired,
    inRoom,
    or(eq(sharedTexts.sameIpOnly, false), eq(sharedTexts.senderIp, clientIp)),
  )!;
}

export function fileVisibilityWhere(
  clientIp: string,
  scope: VisibilityScope,
  roomCode: string | null = null,
  now = new Date(),
): SQL {
  const notExpired = gt(sharedFiles.expiresAt, now);
  const inRoom = roomCode
    ? eq(sharedFiles.roomCode, roomCode)
    : isNull(sharedFiles.roomCode);

  if (scope === "same-ip") {
    return and(
      notExpired,
      inRoom,
      eq(sharedFiles.sameIpOnly, true),
      eq(sharedFiles.senderIp, clientIp),
    )!;
  }
  return and(
    notExpired,
    inRoom,
    or(eq(sharedFiles.sameIpOnly, false), eq(sharedFiles.senderIp, clientIp)),
  )!;
}

export function serializeTextRow(row: SharedTextRow) {
  return {
    id: row.id,
    content: row.content,
    pinned: row.pinned,
    sameIpOnly: row.sameIpOnly,
    roomCode: row.roomCode ?? null,
    senderIp: row.senderIp,
    createdAt: row.createdAt.getTime(),
    expiresAt: row.expiresAt.getTime(),
  };
}

export function serializeFileRow(row: SharedFileRow) {
  const isPrivate = row.sameIpOnly;
  const downloadUrl = `/api/files/${row.id}/download`;
  return {
    id: row.id,
    name: row.name,
    size: row.size,
    mimeType: row.mimeType,
    extension: row.extension,
    category: row.category,
    // Never expose the raw Vercel Blob URL for Same-IP files; always proxy via IP-checked route.
    downloadUrl,
    previewUrl:
      row.category === "image"
        ? isPrivate
          ? `${downloadUrl}?inline=1`
          : row.storageKey
        : undefined,
    pinned: row.pinned,
    sameIpOnly: row.sameIpOnly,
    roomCode: row.roomCode ?? null,
    groupId: row.groupId ?? null,
    groupLabel: row.groupLabel ?? null,
    senderIp: row.senderIp,
    createdAt: row.createdAt.getTime(),
    expiresAt: row.expiresAt.getTime(),
  };
}
