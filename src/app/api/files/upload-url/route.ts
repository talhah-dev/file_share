import { NextResponse } from "next/server";
import type { HandleUploadBody } from "@vercel/blob/client";
import {
  BlobConfigError,
  createClientBlobUploadResponse,
} from "@/lib/server/blob";
import { jsonError } from "@/lib/server/request";

/**
 * Generates short-lived client upload tokens for direct browser -> Vercel Blob uploads.
 * This bypasses serverless request body size limits so large files upload smoothly.
 */
export async function POST(request: Request) {
  try {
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
