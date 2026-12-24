import { NextResponse } from "next/server";
import type { HandleUploadBody } from "@vercel/blob/client";
import {
  BlobConfigError,
  createClientBlobUploadResponse,
} from "@/lib/server/blob";
import { getClientIp, jsonError } from "@/lib/server/request";
import { checkRateLimit } from "@/lib/server/rate-limit";

/**
 * Generates short-lived client upload tokens for direct browser -> Vercel Blob uploads.
 * This bypasses serverless request body size limits so large files upload smoothly.
 */
export async function POST(request: Request) {
  try {
    const limited = checkRateLimit({
      bucket: "files:upload-url",
      key: getClientIp(request),
      limit: 20,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: HandleUploadBody;
    try {
      body = (await request.json()) as HandleUploadBody;
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const result = await createClientBlobUploadResponse(request, body);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BlobConfigError) {
      return jsonError(error.message, 503);
    }
    console.error("[POST /api/files/upload-url]", error);
    return jsonError("Failed to generate upload token", 400);
  }
}
