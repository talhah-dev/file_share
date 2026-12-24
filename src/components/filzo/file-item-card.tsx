"use client";

import React from "react";
import { Pin, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FileTypeIcon } from "@/components/filzo/file-type-icon";
import { ItemActions } from "@/components/filzo/item-actions";
import {
  formatFileSize,
  formatRelativeTime,
  getFileCopyLabel,
} from "@/lib/filzo-utils";
import { cn } from "@/lib/utils";
import type { SharedFileItem, ViewMode } from "@/types/filzo";

export interface FileItemCardProps {
  item: SharedFileItem;
  view: ViewMode;
  index: number;
  now: number | null;
  highlighted?: boolean;
  onCopyLink: (item: SharedFileItem) => void;
  onDownload: (item: SharedFileItem) => void;
  onTogglePin: (id: string) => void;
  onShare: (item: SharedFileItem) => void;
  onQrCode: (item: SharedFileItem) => void;
  onDelete: (id: string) => void;
  onOpen: (item: SharedFileItem) => void;
  onMenuOpenChange: (id: string, open: boolean) => void;
}

export function FileItemCard({
  item,
  view,
  index,
  now,
  highlighted = false,
  onCopyLink,
  onDownload,
  onTogglePin,
  onShare,
  onQrCode,
  onDelete,
  onOpen,
  onMenuOpenChange,
}: FileItemCardProps) {
  const isCard = view === "card";
  const isPack = view === "pack";
  const menuSide = index < 2 && view !== "pack" ? "bottom" : "top";

  return (
    <article
      onClick={() => onOpen(item)}
      className={cn(
        "group relative flex cursor-pointer overflow-visible rounded-[14px] transition-colors duration-150",
        item.pinned
          ? "bg-item-bg-pinned ring-1 ring-inset ring-primary/30 hover:bg-item-bg-pinned-hover"
          : "bg-item-bg ring-1 ring-inset ring-border hover:bg-item-bg-hover",
        highlighted && "ring-2 ring-inset ring-primary",
        isCard && "flex-col gap-3 p-3",
        isPack && "h-[224px] flex-col gap-2.5 p-3",
        !isCard && !isPack && "items-center justify-between gap-3 px-3.5 py-2.5",
      )}
    >
      {/* Image preview when available, otherwise custom flat SVG file-type logo */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden",
          isCard && "h-[132px] w-full rounded-[11px]",
          isPack && "h-[154px] w-full rounded-[11px]",
          !isCard && !isPack && "size-12 rounded-[11px]",
        )}
      >
        {item.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.previewUrl}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover ring-1 ring-inset ring-white/[0.08]"
          />
        ) : (
          <FileTypeIcon
            category={item.category}
            extension={item.extension}
            size={isCard || isPack ? "lg" : "md"}
            className="h-full w-full"
          />
        )}
      </div>

      <div
        className={cn(
          "flex min-w-0 flex-1 items-center justify-between gap-3",
          isCard && "w-full",
          isPack && "w-full items-start",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium tracking-[-0.01em] text-foreground">
            {item.name}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-on-surface-subtle">
            <span>{formatFileSize(item.size)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(item.createdAt, now)}</span>
            {item.pinned && !isPack && (
              <Badge
                variant="default"
                title="Pinned"
                aria-label="Pinned"
                className="ml-0.5 size-5 justify-center p-0"
              >
                <Pin className="size-2.5" />
              </Badge>
            )}
            {item.sameIpOnly && !isPack && (
              <Badge
                variant="secondary"
                title="Same IP only"
                aria-label="Same IP only"
                className="size-5 justify-center p-0"
              >
                <Shield className="size-2.5" />
              </Badge>
            )}
          </div>
        </div>

        {!isPack && (
          <ItemActions
            pinned={item.pinned}
            side={menuSide}
            copyLabel={getFileCopyLabel(item)}
            onCopy={() => onCopyLink(item)}
            onDownload={() => onDownload(item)}
            onTogglePin={() => onTogglePin(item.id)}
            onShare={() => onShare(item)}
            onQrCode={() => onQrCode(item)}
            onDelete={() => onDelete(item.id)}
            onMenuOpenChange={(open) => onMenuOpenChange(item.id, open)}
          />
        )}
      </div>
    </article>
  );
}
