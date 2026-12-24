import { and, eq, gt, or, type SQL } from "drizzle-orm";
import { sharedFiles, sharedTexts, type SharedFileRow, type SharedTextRow } from "@/db/schema";

export type VisibilityScope = "all" | "same-ip";

/**
 * Returns a Drizzle predicate that enforces:
 * 1. Item is not expired (`expires_at > now`)
 * 2. When `scope === "same-ip"`, only items flagged `same_ip_only = true` with matching `sender_ip`.
 * 3. When `scope === "all"`, global items OR `same_ip_only` items matching `sender_ip`.
 */
export function textVisibilityWhere(
  clientIp: string,
  scope: VisibilityScope,
  now = new Date(),
): SQL {
  const notExpired = gt(sharedTexts.expiresAt, now);
  if (scope === "same-ip") {
    return and(
      notExpired,
      eq(sharedTexts.sameIpOnly, true),
      eq(sharedTexts.senderIp, clientIp),
    )!;
  }
  return and(
    notExpired,
    or(eq(sharedTexts.sameIpOnly, false), eq(sharedTexts.senderIp, clientIp)),
  )!;
}

export function fileVisibilityWhere(
  clientIp: string,
  scope: VisibilityScope,
  now = new Date(),
): SQL {
  const notExpired = gt(sharedFiles.expiresAt, now);
  if (scope === "same-ip") {
    return and(
      notExpired,
      eq(sharedFiles.sameIpOnly, true),
      eq(sharedFiles.senderIp, clientIp),
    )!;
  }
  return and(
    notExpired,
    or(eq(sharedFiles.sameIpOnly, false), eq(sharedFiles.senderIp, clientIp)),
  )!;
}

export function serializeTextRow(row: SharedTextRow) {
  return {
    id: row.id,
    content: row.content,
    pinned: row.pinned,
    sameIpOnly: row.sameIpOnly,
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
    senderIp: row.senderIp,
    createdAt: row.createdAt.getTime(),
    expiresAt: row.expiresAt.getTime(),
  };
}
