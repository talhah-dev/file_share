import { z } from "zod";

export const scopeSchema = z.enum(["all", "same-ip"]).default("all");

/**
 * Normalizes a custom room code into a safe lowercase slug (`a-z`, `0-9`, `-`).
 * Returns `null` for the default global lobby.
 */
export function normalizeRoomCode(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return cleaned.length > 0 ? cleaned : null;
}

export const roomCodeSchema = z
  .string()
  .trim()
  .max(40)
  .optional()
  .nullable()
  .transform((val) => normalizeRoomCode(val));

export const categorySchema = z.enum([
  "image",
  "pdf",
  "doc",
  "ppt",
  "sheet",
  "archive",
  "video",
  "audio",
  "code",
  "binary",
  "other",
]);

export const listTextsQuerySchema = z.object({
  scope: scopeSchema,
  room: roomCodeSchema,
  q: z.string().trim().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createTextSchema = z.object({
  content: z.string().trim().min(1, "Text content is required").max(200_000),
  sameIpOnly: z.boolean().optional().default(false),
  roomCode: roomCodeSchema,
});

export const patchItemSchema = z
  .object({
    pinned: z.boolean().optional(),
    sameIpOnly: z.boolean().optional(),
  })
  .refine(
    (data) => data.pinned !== undefined || data.sameIpOnly !== undefined,
    { message: "Provide at least one field to update (pinned or sameIpOnly)" },
  );

export const listFilesQuerySchema = z.object({
  scope: scopeSchema,
  room: roomCodeSchema,
  category: categorySchema.optional(),
  q: z.string().trim().max(255).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createFileMetadataSchema = z.object({
  name: z.string().trim().min(1, "File name is required").max(255),
  size: z.number().finite().nonnegative(),
  mimeType: z.string().trim().min(1).max(200).optional().default("application/octet-stream"),
  storageKey: z.string().trim().url("storageKey must be a valid Vercel Blob URL"),
  sameIpOnly: z.boolean().optional().default(false),
  roomCode: roomCodeSchema,
  groupId: z.string().uuid().optional().nullable(),
  groupLabel: z.string().trim().max(80).optional().nullable(),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Search query q is required").max(255),
  type: z.enum(["all", "text", "file"]).default("all"),
  scope: scopeSchema,
  room: roomCodeSchema,
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
