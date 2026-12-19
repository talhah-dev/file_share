"use client";

import React, { useEffect, useRef } from "react";
import { X, Copy, Download, Pin, PinOff, Trash2, Share2, Shield, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FileTypeIcon } from "@/components/filzo/file-type-icon";
import { formatExpiry, formatFileSize, formatRelativeTime } from "@/lib/filzo-utils";
import type { PreviewTarget, SharedFileItem, SharedTextItem } from "@/types/filzo";

export interface ItemPreviewDialogProps {
  target: PreviewTarget | null;
  now: number | null;
  onClose: () => void;
  onCopyText: (item: SharedTextItem) => void;
  onCopyFileLink: (item: SharedFileItem) => void;
  onDownloadFile: (item: SharedFileItem) => void;
  onTogglePinText: (id: string) => void;
  onTogglePinFile: (id: string) => void;
  onShareText: (item: SharedTextItem) => void;
  onShareFile: (item: SharedFileItem) => void;
  onDeleteText: (id: string) => void;
  onDeleteFile: (id: string) => void;
}

/**
 * Native modal `<dialog>` for reading full shared text or inspecting uploaded files.
 * Follows modern `<dialog>` guidance (showModal, closedby="any" + Safari light-dismiss fallback).
 */
export function ItemPreviewDialog({
  target,
  now,
  onClose,
  onCopyText,
  onCopyFileLink,
  onDownloadFile,
  onTogglePinText,
  onTogglePinFile,
  onShareText,
  onShareFile,
  onDeleteText,
  onDeleteFile,
}: ItemPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (target && !dialog.open) {
      dialog.showModal();
    } else if (!target && dialog.open) {
      dialog.close();
    }
  }, [target]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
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

  const item = target?.item;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      aria-labelledby="filzo-preview-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      className="filzo-dialog m-auto w-[min(92vw,540px)] rounded-[18px] bg-[#191520] p-0 text-foreground ring-1 ring-inset ring-white/[0.1] backdrop:bg-[#09080b]/75"
    >
      {target && item && (
        <div className="flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <h1 id="filzo-preview-title" className="truncate text-[15px] font-medium">
                {target.kind === "text" ? "Shared text" : target.item.name}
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

            <form method="dialog">
              <button
                type="submit"
                value="close"
                aria-label="Close"
                className="inline-flex size-8 items-center justify-center rounded-full bg-surface-container text-muted-foreground outline-none transition-colors hover:bg-surface-container-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" />
              </button>
            </form>
          </div>

          <div className="max-h-[60vh] overflow-y-auto px-5 py-4">
            {target.kind === "text" ? (
              <pre className="whitespace-pre-wrap break-words font-sans text-[15px] leading-[1.65] text-on-surface-variant select-text">
                {target.item.content}
              </pre>
            ) : (
              <div className="flex flex-col items-center gap-4">
                {target.item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={target.item.previewUrl}
                    alt={target.item.name}
                    className="max-h-[42vh] w-full rounded-[12px] object-contain ring-1 ring-inset ring-white/[0.08]"
                  />
                ) : (
                  <FileTypeIcon
                    category={target.item.category}
                    extension={target.item.extension}
                    size="lg"
                    className="h-36 w-full max-w-[220px]"
                  />
                )}
                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[12px] text-on-surface-subtle">
                  <span>{formatFileSize(target.item.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{target.item.extension.toUpperCase() || "FILE"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTime(target.item.createdAt, now)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatExpiry(target.item.expiresAt, now)}</span>
                </div>
              </div>
            )}

            {target.kind === "text" && (
              <p className="mt-4 font-mono text-[11.5px] text-on-surface-subtle">
                {formatRelativeTime(target.item.createdAt, now)} · {formatExpiry(target.item.expiresAt, now)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  target.kind === "text" ? onTogglePinText(item.id) : onTogglePinFile(item.id)
                }
                className="filzo-surface-interactive inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                {item.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                <span>{item.pinned ? "Unpin" : "Pin"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  target.kind === "text" ? onShareText(target.item) : onShareFile(target.item)
                }
                className="filzo-surface-interactive inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                <Share2 className="size-3.5" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (target.kind === "text") onDeleteText(item.id);
                  else onDeleteFile(item.id);
                  onClose();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-destructive/15 px-3 text-[12.5px] font-medium text-destructive transition-colors hover:bg-destructive/25"
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  target.kind === "text"
                    ? onCopyText(target.item)
                    : onCopyFileLink(target.item)
                }
                className="filzo-surface-interactive inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
              >
                <Copy className="size-3.5" />
                <span>{target.kind === "text" ? "Copy" : "Copy link"}</span>
              </button>

              {target.kind === "file" && (
                <button
                  type="button"
                  onClick={() => onDownloadFile(target.item)}
                  className="filzo-btn-primary inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-semibold"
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
