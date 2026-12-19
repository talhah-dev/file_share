"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Copy,
  Download,
  ExternalLink,
  Pin,
  PinOff,
  QrCode,
  Trash2,
  Share2,
  Shield,
  Globe,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CodePreview } from "@/components/filzo/code-preview";
import { FilePreviewBody } from "@/components/filzo/file-preview-body";
import { detectTextContent, isTextPreviewableExtension } from "@/lib/content-detect";
import { formatExpiry, formatRelativeTime } from "@/lib/filzo-utils";
import { cn } from "@/lib/utils";
import type { PreviewTarget, SharedFileItem, SharedTextItem } from "@/types/filzo";

export interface ItemPreviewDialogProps {
  target: PreviewTarget | null;
  imageFiles: SharedFileItem[];
  now: number | null;
  onClose: () => void;
  onSelectFile: (item: SharedFileItem) => void;
  onCopyText: (item: SharedTextItem) => void;
  onCopyFileLink: (item: SharedFileItem) => void;
  onDownloadFile: (item: SharedFileItem) => void;
  onTogglePinText: (id: string) => void;
  onTogglePinFile: (id: string) => void;
  onShareText: (item: SharedTextItem) => void;
  onShareFile: (item: SharedFileItem) => void;
  onQrCode: (target: PreviewTarget) => void;
  onDeleteText: (id: string) => void;
  onDeleteFile: (id: string) => void;
}

/**
 * Native modal `<dialog>` for reading shared text (with smart link/code/JSON highlighting)
 * and previewing uploaded media/PDF/code files.
 */
export function ItemPreviewDialog({
  target,
  imageFiles,
  now,
  onClose,
  onSelectFile,
  onCopyText,
  onCopyFileLink,
  onDownloadFile,
  onTogglePinText,
  onTogglePinFile,
  onShareText,
  onShareFile,
  onQrCode,
  onDeleteText,
  onDeleteFile,
}: ItemPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  const item = target?.item;
  const activeId = item?.id ?? null;

  // Reset JSON view toggle when opening a different item.
  const [prevActiveId, setPrevActiveId] = useState(activeId);
  if (prevActiveId !== activeId) {
    setPrevActiveId(activeId);
    if (showRawJson) setShowRawJson(false);
  }

  const detectedText = useMemo(
    () => (target?.kind === "text" ? detectTextContent(target.item.content) : null),
    [target],
  );

  const imageIndex = useMemo(() => {
    if (target?.kind !== "file" || !target.item.previewUrl) return -1;
    return imageFiles.findIndex((f) => f.id === target.item.id);
  }, [target, imageFiles]);

  const handlePrevImage = () => {
    if (imageIndex < 0 || imageFiles.length < 2) return;
    const prev = imageFiles[(imageIndex - 1 + imageFiles.length) % imageFiles.length];
    if (prev) onSelectFile(prev);
  };

  const handleNextImage = () => {
    if (imageIndex < 0 || imageFiles.length < 2) return;
    const next = imageFiles[(imageIndex + 1) % imageFiles.length];
    if (next) onSelectFile(next);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (target && !dialog.open) {
      dialog.showModal();
    } else if (!target && dialog.open) {
      dialog.close();
    }
  }, [target]);

  // Arrow keys step through shared images when previewing an image.
  useEffect(() => {
    if (imageIndex < 0 || imageFiles.length < 2) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = imageFiles[(imageIndex - 1 + imageFiles.length) % imageFiles.length];
        if (prev) onSelectFile(prev);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = imageFiles[(imageIndex + 1) % imageFiles.length];
        if (next) onSelectFile(next);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [imageIndex, imageFiles, onSelectFile]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const isWidePreview = Boolean(
    (target?.kind === "text" && (detectedText?.kind === "code" || detectedText?.kind === "json")) ||
      (target?.kind === "file" &&
        target.item.downloadUrl &&
        (target.item.previewUrl ||
          target.item.category === "video" ||
          target.item.category === "pdf" ||
          target.item.category === "code" ||
          isTextPreviewableExtension(target.item.extension))),
  );

  const primaryLink =
    detectedText?.kind === "link" && detectedText.url
      ? detectedText.url
      : detectedText?.inlineUrl?.url ?? null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      aria-labelledby="filzo-preview-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      className={cn(
        "filzo-dialog m-auto rounded-[18px] bg-popover p-0 text-foreground ring-1 ring-inset ring-border-strong backdrop:bg-[#09080b]/60",
        isWidePreview ? "w-[min(94vw,680px)]" : "w-[min(92vw,540px)]",
      )}
    >
      {target && item && (
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <h1 id="filzo-preview-title" className="truncate text-[15px] font-medium">
                {target.kind === "text"
                  ? detectedText?.kind === "json"
                    ? "JSON"
                    : detectedText?.kind === "code"
                      ? detectedText.language === "shell"
                        ? "Command"
                        : "Code"
                      : detectedText?.kind === "link"
                        ? "Link"
                        : "Shared text"
                  : target.item.name}
              </h1>
              {item.sameIpOnly ? (
                <Badge variant="default">
                  <Shield className="size-2.5" /> Same IP
                </Badge>
              ) : (
                <Badge variant="muted">
                  <Globe className="size-2.5" /> Global
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {target.kind === "text" && detectedText?.kind === "json" && (
                <button
                  type="button"
                  onClick={() => setShowRawJson((r) => !r)}
                  className="filzo-surface-interactive inline-flex h-7 cursor-pointer items-center rounded-[8px] px-2.5 font-mono text-[11px] font-medium text-on-surface-variant"
                >
                  {showRawJson ? "Formatted" : "Raw"}
                </button>
              )}

              <form method="dialog">
                <button
                  type="submit"
                  value="close"
                  aria-label="Close"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-surface-container text-muted-foreground outline-none transition-colors hover:bg-surface-container-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-4" />
                </button>
              </form>
            </div>
          </div>

          <div className="max-h-[65vh] overflow-y-auto px-5 py-4">
            {target.kind === "text" ? (
              <>
                {detectedText?.kind === "json" && detectedText.formattedJson && !showRawJson ? (
                  <CodePreview code={detectedText.formattedJson} language="json" />
                ) : detectedText?.kind === "code" ? (
                  <CodePreview
                    code={target.item.content}
                    language={detectedText.language === "shell" ? "shell" : "code"}
                  />
                ) : detectedText?.kind === "link" && detectedText.url ? (
                  <a
                    href={detectedText.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block break-all rounded-[12px] bg-primary/10 px-4 py-3 font-mono text-[14px] leading-[1.6] text-[#7c3aed] ring-1 ring-inset ring-primary/25 transition-colors hover:bg-primary/15 dark:text-[#d9b8ff]"
                  >
                    {target.item.content}
                  </a>
                ) : (
                  <pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-[1.65] text-on-surface-variant select-text">
                    {target.item.content}
                  </pre>
                )}

                <p className="mt-4 font-mono text-[11.5px] text-on-surface-subtle">
                  {formatRelativeTime(target.item.createdAt, now)} · {formatExpiry(target.item.expiresAt, now)}
                </p>
              </>
            ) : (
              <FilePreviewBody
                item={target.item}
                now={now}
                imageIndex={imageIndex}
                imageCount={imageFiles.length}
                onPrevImage={handlePrevImage}
                onNextImage={handleNextImage}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  target.kind === "text" ? onTogglePinText(item.id) : onTogglePinFile(item.id)
                }
                className="filzo-surface-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                {item.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                <span>{item.pinned ? "Unpin" : "Pin"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  target.kind === "text" ? onShareText(target.item) : onShareFile(target.item)
                }
                className="filzo-surface-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                <Share2 className="size-3.5" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const snapshot = target;
                  onClose();
                  onQrCode(snapshot);
                }}
                className="filzo-surface-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                <QrCode className="size-3.5" />
                <span>QR</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (target.kind === "text") onDeleteText(item.id);
                  else onDeleteFile(item.id);
                  onClose();
                }}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] bg-destructive/15 px-3 text-[12.5px] font-medium text-destructive transition-colors hover:bg-destructive/25"
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {target.kind === "text" && primaryLink && (
                <a
                  href={primaryLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="filzo-surface-interactive inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
                >
                  <ExternalLink className="size-3.5" />
                  <span>Open link</span>
                </a>
              )}

              <button
                type="button"
                onClick={() =>
                  target.kind === "text"
                    ? onCopyText(target.item)
                    : onCopyFileLink(target.item)
                }
                className="filzo-surface-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                <Copy className="size-3.5" />
                <span>{target.kind === "text" ? "Copy" : "Copy link"}</span>
              </button>

              {target.kind === "file" && (
                <button
                  type="button"
                  onClick={() => onDownloadFile(target.item)}
                  className="filzo-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-semibold"
                >
                  <Download className="size-3.5" />
                  <span>Download</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
