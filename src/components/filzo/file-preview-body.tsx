"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ZoomIn, ZoomOut } from "lucide-react";
import { FileTypeIcon } from "@/components/filzo/file-type-icon";
import { CodePreview } from "@/components/filzo/code-preview";
import {
  detectLanguageFromExtension,
  isTextPreviewableExtension,
} from "@/lib/content-detect";
import { formatExpiry, formatFileSize, formatRelativeTime } from "@/lib/filzo-utils";
import { cn } from "@/lib/utils";
import type { SharedFileItem } from "@/types/filzo";

const MAX_TEXT_PREVIEW_BYTES = 200_000;

export interface FilePreviewBodyProps {
  item: SharedFileItem;
  now: number | null;
  imageIndex: number;
  imageCount: number;
  onPrevImage?: () => void;
  onNextImage?: () => void;
}

/**
 * Rich inline previewer for shared files inside ItemPreviewDialog:
 * images (with zoom & gallery arrows), video, audio, PDF iframe,
 * and local text/code/JSON files (capped at 200 KB for responsiveness).
 */
export function FilePreviewBody({
  item,
  now,
  imageIndex,
  imageCount,
  onPrevImage,
  onNextImage,
}: FilePreviewBodyProps) {
  const [zoomed, setZoomed] = useState(false);
  const [textState, setTextState] = useState<{
    sourceUrl: string;
    content: string;
    truncated: boolean;
    error: boolean;
  } | null>(null);

  const isTextFile = Boolean(
    item.downloadUrl &&
      (item.category === "code" ||
        isTextPreviewableExtension(item.extension) ||
        item.mimeType.startsWith("text/") ||
        item.mimeType === "application/json"),
  );

  // Reset zoom when switching between images (React-official state adjustment pattern).
  const [prevItemId, setPrevItemId] = useState(item.id);
  if (prevItemId !== item.id) {
    setPrevItemId(item.id);
    if (zoomed) setZoomed(false);
  }

  useEffect(() => {
    if (!isTextFile || !item.downloadUrl) return;
    let cancelled = false;
    const url = item.downloadUrl;

    const load = async () => {
      try {
        const res = await fetch(url);
        const raw = await res.text();
        if (cancelled) return;
        const truncated = raw.length > MAX_TEXT_PREVIEW_BYTES;
        let content = truncated ? raw.slice(0, MAX_TEXT_PREVIEW_BYTES) : raw;

        if (!truncated && item.extension.toLowerCase() === "json") {
          try {
            content = JSON.stringify(JSON.parse(content), null, 2);
          } catch {
            // Keep raw text if invalid JSON
          }
        }
        setTextState({ sourceUrl: url, content, truncated, error: false });
      } catch {
        if (!cancelled) {
          setTextState({ sourceUrl: url, content: "", truncated: false, error: true });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isTextFile, item.downloadUrl, item.extension]);

  const lang = detectLanguageFromExtension(item.extension);
  const canNavigateImages = Boolean(item.previewUrl && imageCount > 1);
  const currentText =
    item.downloadUrl && textState?.sourceUrl === item.downloadUrl ? textState : null;

  return (
    <div className="flex flex-col items-center gap-4">
      {item.previewUrl ? (
        <div className="relative w-full overflow-hidden rounded-[12px] bg-black/[0.04] ring-1 ring-inset ring-border dark:bg-black/30">
          <div
            className={cn(
              "flex max-h-[52vh] w-full items-center justify-center overflow-auto",
              zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
            )}
            onClick={() => setZoomed((z) => !z)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.previewUrl}
              alt={item.name}
              className={cn(
                "transition-transform duration-200 ease-out",
                zoomed
                  ? "max-w-none w-auto scale-150 origin-center"
                  : "max-h-[52vh] w-full object-contain",
              )}
            />
          </div>

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
            title={zoomed ? "Zoom out" : "Zoom in"}
            className="absolute right-2.5 top-2.5 inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-popover/85 text-on-surface-variant ring-1 ring-inset ring-border-strong backdrop-blur-sm transition-colors hover:bg-surface-container-hover hover:text-foreground"
          >
            {zoomed ? <ZoomOut className="size-3.5" /> : <ZoomIn className="size-3.5" />}
          </button>

          {canNavigateImages && (
            <>
              <button
                type="button"
                onClick={onPrevImage}
                aria-label="Previous image"
                className="absolute left-2.5 top-1/2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-popover/85 text-on-surface-variant ring-1 ring-inset ring-border-strong backdrop-blur-sm transition-colors hover:bg-surface-container-hover hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={onNextImage}
                aria-label="Next image"
                className="absolute right-2.5 top-1/2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-popover/85 text-on-surface-variant ring-1 ring-inset ring-border-strong backdrop-blur-sm transition-colors hover:bg-surface-container-hover hover:text-foreground"
              >
                <ChevronRight className="size-4" />
              </button>
              <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-popover/85 px-2.5 py-0.5 font-mono text-[11px] text-on-surface-variant ring-1 ring-inset ring-border-strong backdrop-blur-sm">
                {imageIndex + 1} / {imageCount}
              </span>
            </>
          )}
        </div>
      ) : item.category === "video" && item.downloadUrl ? (
        <video
          controls
          playsInline
          preload="metadata"
          src={item.downloadUrl}
          className="max-h-[52vh] w-full rounded-[12px] bg-black ring-1 ring-inset ring-border"
        />
      ) : item.category === "audio" && item.downloadUrl ? (
        <div className="flex w-full flex-col items-center gap-4 rounded-[12px] bg-black/[0.03] px-5 py-6 ring-1 ring-inset ring-border dark:bg-white/[0.03]">
          <FileTypeIcon category="audio" extension={item.extension} size="md" />
          <audio controls preload="metadata" src={item.downloadUrl} className="w-full" />
        </div>
      ) : item.category === "pdf" && item.downloadUrl ? (
        <div className="flex w-full flex-col gap-2">
          <iframe
            src={item.downloadUrl}
            title={item.name}
            className="h-[52vh] w-full rounded-[12px] bg-white ring-1 ring-inset ring-border"
          />
          <a
            href={item.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 self-end text-[12px] font-medium text-primary hover:underline"
          >
            <ExternalLink className="size-3" />
            <span>Open PDF in new tab</span>
          </a>
        </div>
      ) : isTextFile ? (
        <div className="w-full space-y-2">
          {!currentText ? (
            <div className="flex h-36 w-full items-center justify-center rounded-[12px] bg-black/[0.03] text-[13px] text-on-surface-subtle ring-1 ring-inset ring-border dark:bg-black/25">
              Loading preview…
            </div>
          ) : currentText.error ? (
            <FileTypeIcon
              category={item.category}
              extension={item.extension}
              size="lg"
              className="mx-auto h-36 w-full max-w-[220px]"
            />
          ) : lang === "plain" ? (
            <pre className="max-h-[48vh] overflow-auto whitespace-pre-wrap break-words rounded-[12px] bg-black/[0.035] p-3.5 font-mono text-[13px] leading-[1.65] text-on-surface-variant ring-1 ring-inset ring-border select-text dark:bg-black/30">
              {currentText.content}
            </pre>
          ) : (
            <CodePreview
              code={currentText.content}
              language={lang}
              className="max-h-[48vh] overflow-y-auto"
            />
          )}
          {currentText?.truncated && (
            <p className="font-mono text-[11px] text-on-surface-subtle">
              Showing first 200 KB · Download for full file
            </p>
          )}
        </div>
      ) : (
        <FileTypeIcon
          category={item.category}
          extension={item.extension}
          size="lg"
          className="h-36 w-full max-w-[220px]"
        />
      )}

      <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[12px] text-on-surface-subtle">
        <span>{formatFileSize(item.size)}</span>
        <span aria-hidden="true">·</span>
        <span>{item.extension.toUpperCase() || "FILE"}</span>
        <span aria-hidden="true">·</span>
        <span>{formatRelativeTime(item.createdAt, now)}</span>
        <span aria-hidden="true">·</span>
        <span>{formatExpiry(item.expiresAt, now)}</span>
      </div>
    </div>
  );
}
