import type { FileCategory, SharedFileItem } from "@/types/filzo";

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value >= 100 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
}

export function getFileExtension(name: string): string {
  const parts = name.split(".");
  if (parts.length < 2) return "";
  return parts.pop()?.toLowerCase().slice(0, 6) ?? "";
}

export function getFileCategory(name: string, mimeType = ""): FileCategory {
  const ext = getFileExtension(name);
  const mime = mimeType.toLowerCase();

  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "ico"].includes(ext)) {
    return "image";
  }
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (
    ["doc", "docx", "rtf", "odt", "pages"].includes(ext) ||
    mime.includes("wordprocessingml") ||
    mime === "application/msword"
  ) {
    return "doc";
  }
  if (
    ["ppt", "pptx", "key", "odp"].includes(ext) ||
    mime.includes("presentationml") ||
    mime === "application/vnd.ms-powerpoint"
  ) {
    return "ppt";
  }
  if (
    ["xls", "xlsx", "csv", "numbers", "ods"].includes(ext) ||
    mime.includes("spreadsheetml") ||
    mime === "application/vnd.ms-excel" ||
    mime === "text/csv"
  ) {
    return "sheet";
  }
  if (
    ["zip", "rar", "7z", "tar", "gz", "bz2", "xz"].includes(ext) ||
    mime.includes("zip") ||
    mime.includes("archive") ||
    mime.includes("compressed")
  ) {
    return "archive";
  }
  if (mime.startsWith("video/") || ["mp4", "mov", "mkv", "webm", "avi", "m4v"].includes(ext)) {
    return "video";
  }
  if (mime.startsWith("audio/") || ["mp3", "wav", "flac", "ogg", "m4a", "aac"].includes(ext)) {
    return "audio";
  }
  if (
    [
      "ts",
      "tsx",
      "js",
      "jsx",
      "json",
      "html",
      "css",
      "py",
      "go",
      "rs",
      "java",
      "c",
      "cpp",
      "sql",
      "md",
      "txt",
      "yml",
      "yaml",
      "xml",
      "sh",
    ].includes(ext) ||
    mime.startsWith("text/")
  ) {
    return "code";
  }
  if (["exe", "dmg", "apk", "msi", "deb", "appimage", "iso", "bin"].includes(ext)) {
    return "binary";
  }
  return "other";
}

export function formatRelativeTime(createdAt: number, now: number | null): string {
  if (now === null) return "Recently";
  const diffMs = Math.max(0, now - createdAt);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatExpiry(expiresAt: number, now: number | null): string {
  if (now === null) return "30d left";
  const remainingMs = Math.max(0, expiresAt - now);
  const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  if (days <= 0) return "Expiring";
  if (days === 1) return "1d left";
  return `${days}d left`;
}

export function buildShareLink(kind: "text" | "file" | "group", id: string): string {
  if (typeof window === "undefined") return `https://filzo.app/${kind}/${id}`;
  return `${window.location.origin}/#${kind}-${id}`;
}

export function getFileCopyLabel(item: SharedFileItem): string {
  if (item.category === "image") return "Copy image";
  if (item.category === "code" || item.extension === "txt" || item.extension === "csv") {
    return "Copy text";
  }
  return "Copy link";
}

function imageBlobToPngBlob(blob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (png) => {
            URL.revokeObjectURL(objectUrl);
            if (png) resolve(png);
            else reject(new Error("PNG conversion failed"));
          },
          "image/png",
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image decode failed"));
    };
    img.src = objectUrl;
  });
}

/**
 * Copies the actual image pixels (for images) or text content (for code/text files)
 * to the OS clipboard using a same-origin `?proxy=1` fetch.
 * Falls back honestly to copying the share link for PDFs/binaries that browsers
 * do not permit web pages to place directly on the OS file clipboard.
 */
export async function copyFileToClipboard(
  item: SharedFileItem,
): Promise<{ ok: boolean; mode: "image" | "text" | "link" }> {
  const proxyUrl = `/api/files/${item.id}/download?proxy=1`;

  if (
    item.category === "image" &&
    typeof ClipboardItem !== "undefined" &&
    typeof navigator !== "undefined" &&
    navigator.clipboard?.write
  ) {
    try {
      const res = await fetch(proxyUrl);
      if (res.ok) {
        const rawBlob = await res.blob();
        const pngBlob =
          rawBlob.type === "image/png" ? rawBlob : await imageBlobToPngBlob(rawBlob);
        await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
        return { ok: true, mode: "image" };
      }
    } catch {
      // Fall back to link copy below
    }
  }

  if (
    item.category === "code" ||
    item.extension === "txt" ||
    item.extension === "csv"
  ) {
    try {
      const res = await fetch(proxyUrl);
      if (res.ok) {
        const text = await res.text();
        const ok = await copyToClipboard(text);
        if (ok) return { ok: true, mode: "text" };
      }
    } catch {
      // Fall back to link copy below
    }
  }

  const ok = await copyToClipboard(buildShareLink("file", item.id));
  return { ok, mode: "link" };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export async function sharePayload(title: string, text: string, url?: string): Promise<"shared" | "copied"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "shared";
      }
    }
  }
  await copyToClipboard(url ? `${text}\n${url}` : text);
  return "copied";
}

/**
 * Generates an offscreen crisp text bitmap as a data URL for InteractiveParticles.
 */
export function createParticleTextDataUrl(text: string): string {
  const width = 920;
  const height = 240;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  const fontFamily =
    getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim() ||
    '"DM Sans", system-ui, sans-serif';
  ctx.font = `800 202px ${fontFamily}`;
  ctx.fillText(text, width / 2, height / 2 + 8);

  // Subtle violet accent dot right after the wordmark (no gradient)
  const metrics = ctx.measureText(text);
  const dotX = width / 2 + metrics.width / 2 + 26;
  const dotY = height / 2 + 54;
  ctx.fillStyle = "#A963FE";
  ctx.beginPath();
  ctx.arc(dotX, dotY, 15, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toDataURL("image/png");
}
