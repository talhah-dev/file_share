import { del, getDownloadUrl, put } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

export const BLOB_PREFIX = "filzo";

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function getBlobTokenOrThrow(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new BlobConfigError(
      "Vercel Blob is not configured yet. Add BLOB_READ_WRITE_TOKEN to .env.local.",
    );
  }
  return token;
}

export class BlobConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlobConfigError";
  }
}

export function sanitizeBlobFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "file";
}

export async function uploadFileToBlob(file: File): Promise<{
  url: string;
  pathname: string;
  contentType: string;
}> {
  const token = getBlobTokenOrThrow();
  const safeName = sanitizeBlobFilename(file.name);
  const path = `${BLOB_PREFIX}/${Date.now()}-${safeName}`;

  const blob = await put(path, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type || "application/octet-stream",
    token,
  });

  return {
    url: blob.url,
    pathname: blob.pathname,
    contentType: blob.contentType || file.type || "application/octet-stream",
  };
}

export async function deleteBlobUrls(urls: string[]): Promise<void> {
  if (urls.length === 0 || !isBlobConfigured()) return;
  const token = getBlobTokenOrThrow();
  await del(urls, { token });
}

export function buildBlobDownloadUrl(url: string): string {
  return getDownloadUrl(url);
}

export async function createClientBlobUploadResponse(
  request: Request,
  body: HandleUploadBody,
) {
  const token = getBlobTokenOrThrow();

  return handleUpload({
    body,
    request,
    token,
    onBeforeGenerateToken: async () => ({
      addRandomSuffix: true,
      allowOverwrite: false,
      tokenPayload: JSON.stringify({ prefix: BLOB_PREFIX }),
    }),
    onUploadCompleted: async ({ blob }) => {
      // Metadata persistence is performed explicitly via POST /api/files
      // after the client upload completes, keeping this callback stateless.
      void blob;
    },
  });
}
