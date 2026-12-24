import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { sharedFiles, sharedTexts } from "@/db/schema";
import { getFileCategory, getFileExtension } from "@/lib/filzo-utils";
import { uploadFileToBlob } from "@/lib/server/blob";
import { getClientIp, getExpiresAt } from "@/lib/server/request";

/**
 * Handles incoming Android/mobile Web Share Target POST requests
 * (`multipart/form-data` with optional `title`, `text`, `url`, and `files`).
 * Saves received content into Filzo and redirects back to the main page.
 */
export async function POST(request: Request) {
  const redirectBase = new URL("/", request.url);

  try {
    const formData = await request.formData();
    const clientIp = getClientIp(request);
    const expiresAt = getExpiresAt();
    const db = getDb();

    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (files.length > 0) {
      await Promise.all(
        files.map(async (file) => {
          const uploaded = await uploadFileToBlob(file);
          await db.insert(sharedFiles).values({
            name: file.name || "shared-file",
            size: file.size,
            mimeType: uploaded.contentType,
            extension: getFileExtension(file.name),
            category: getFileCategory(file.name, uploaded.contentType),
            storageKey: uploaded.url,
            sameIpOnly: false,
            roomCode: null,
            senderIp: clientIp,
            expiresAt,
          });
        }),
      );
      redirectBase.searchParams.set("tab", "files");
      redirectBase.searchParams.set("shared", "1");
      return NextResponse.redirect(redirectBase, 303);
    }

    const title = String(formData.get("title") ?? "").trim();
    const text = String(formData.get("text") ?? "").trim();
    const url = String(formData.get("url") ?? "").trim();

    const parts = [title, text, url].filter(Boolean);
    // Avoid duplicating url if text already contains it
    const deduped = parts.filter((part, idx) => {
      if (idx === parts.length - 1 && url && part === url && text.includes(url)) {
        return false;
      }
      return true;
    });
    const combined = deduped.join("\n").trim();

    if (combined) {
      await db.insert(sharedTexts).values({
        content: combined.slice(0, 200_000),
        sameIpOnly: false,
        roomCode: null,
        senderIp: clientIp,
        expiresAt,
      });
      redirectBase.searchParams.set("tab", "text");
      redirectBase.searchParams.set("shared", "1");
    }

    return NextResponse.redirect(redirectBase, 303);
  } catch (error) {
    console.error("[POST /api/share-target]", error);
    redirectBase.searchParams.set("shared", "error");
    return NextResponse.redirect(redirectBase, 303);
  }
}
