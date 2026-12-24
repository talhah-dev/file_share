"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  Download,
  Layers,
  Pin,
  PinOff,
  QrCode,
  Share2,
  Shield,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FileTypeIcon } from "@/components/filzo/file-type-icon";
import { FileItemCard } from "@/components/filzo/file-item-card";
import { EASE_OUT } from "@/lib/ease";
import { formatFileSize, formatRelativeTime } from "@/lib/filzo-utils";
import { cn } from "@/lib/utils";
import type { SharedFileItem, ViewMode } from "@/types/filzo";

export interface FileGroupEntry {
  kind: "group";
  id: string;
  groupId: string;
  label: string;
  items: SharedFileItem[];
  pinned: boolean;
  sameIpOnly: boolean;
  totalSize: number;
  createdAt: number;
}

export interface FileGroupCardProps {
  group: FileGroupEntry;
  view: ViewMode;
  index: number;
  now: number | null;
  highlightedId: string | null;
  onDownloadGroup: (groupId: string, label: string) => void;
  onTogglePinGroup: (groupId: string, pinned: boolean) => void;
  onDeleteGroup: (groupId: string, items: SharedFileItem[]) => void;
  onShareGroup: (group: FileGroupEntry) => void;
  onQrGroup: (group: FileGroupEntry) => void;
  onCopyFile: (item: SharedFileItem) => void;
  onDownloadFile: (item: SharedFileItem) => void;
  onTogglePinFile: (id: string) => void;
  onShareFile: (item: SharedFileItem) => void;
  onQrFile: (item: SharedFileItem) => void;
  onDeleteFile: (id: string) => void;
  onOpenFile: (item: SharedFileItem) => void;
  onMenuOpenChange: (id: string, open: boolean) => void;
}

export function FileGroupCard({
  group,
  view,
  now,
  highlightedId,
  onDownloadGroup,
  onTogglePinGroup,
  onDeleteGroup,
  onShareGroup,
  onQrGroup,
  onCopyFile,
  onDownloadFile,
  onTogglePinFile,
  onShareFile,
  onQrFile,
  onDeleteFile,
  onOpenFile,
  onMenuOpenChange,
}: FileGroupCardProps) {
  const [expanded, setExpanded] = useState(false);
  const isCompact = view === "pack";
  const isHighlighted =
    highlightedId === group.groupId ||
    group.items.some((item) => item.id === highlightedId);

  return (
    <article
      className={cn(
        "relative flex flex-col overflow-visible rounded-[14px] transition-colors duration-150",
        group.pinned
          ? "bg-item-bg-pinned ring-1 ring-inset ring-primary/30"
          : "bg-item-bg ring-1 ring-inset ring-border",
        isHighlighted && "ring-2 ring-inset ring-primary",
        isCompact && "h-[224px] p-3",
      )}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => !isCompact && setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!isCompact) setExpanded((v) => !v);
          }
        }}
        className={cn(
          "flex cursor-pointer items-center justify-between gap-3",
          isCompact ? "h-full flex-col items-start" : "px-3.5 py-2.5",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* Stacked thumbnails preview (up to 3 items) */}
          <div className="relative flex size-12 shrink-0 items-center justify-center">
            {group.items.slice(0, 3).map((item, idx) => (
              <div
                key={item.id}
                style={{
                  transform: `translate(${idx * 3}px, ${idx * -2}px)`,
                  zIndex: 3 - idx,
                }}
                className="absolute inset-0 size-10 overflow-hidden rounded-[9px] ring-1 ring-inset ring-white/[0.12] bg-surface-container"
              >
                {item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.previewUrl}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FileTypeIcon
                    category={item.category}
                    extension={item.extension}
                    size="sm"
                    className="h-full w-full"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-[14px] font-medium tracking-[-0.01em] text-foreground">
                {group.label}
              </p>
              <Badge variant="default" className="shrink-0 font-mono text-[10px]">
                <Layers className="size-2.5" />
                {group.items.length}
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-on-surface-subtle">
              <span>{formatFileSize(group.totalSize)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(group.createdAt, now)}</span>
              {group.pinned && !isCompact && (
                <Badge
                  variant="default"
                  title="Pinned"
                  aria-label="Pinned"
                  className="ml-0.5 size-5 justify-center p-0"
                >
                  <Pin className="size-2.5" />
                </Badge>
              )}
              {group.sameIpOnly && !isCompact && (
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
        </div>

        {!isCompact && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex shrink-0 items-center gap-1"
          >
            <button
              type="button"
              onClick={() => onDownloadGroup(group.groupId, group.label)}
              title="Download all as ZIP"
              aria-label="Download all as ZIP"
              className="filzo-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] px-2.5 text-[12px] font-semibold"
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">ZIP</span>
            </button>

            <button
              type="button"
              onClick={() => onTogglePinGroup(group.groupId, group.pinned)}
              title={group.pinned ? "Unpin group" : "Pin group"}
              aria-label={group.pinned ? "Unpin group" : "Pin group"}
              className="filzo-surface-interactive inline-flex size-8 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:text-foreground"
            >
              {group.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => onShareGroup(group)}
              title="Share group link"
              aria-label="Share group link"
              className="hidden filzo-surface-interactive size-8 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              <Share2 className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onQrGroup(group)}
              title="QR code"
              aria-label="QR code"
              className="hidden filzo-surface-interactive size-8 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              <QrCode className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDeleteGroup(group.groupId, group.items)}
              title="Delete group"
              aria-label="Delete group"
              className="filzo-surface-interactive inline-flex size-8 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Collapse group" : "Expand group"}
              className="filzo-surface-interactive inline-flex size-8 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:text-foreground"
            >
              <ChevronDown
                className={cn(
                  "size-4 transition-transform duration-200",
                  expanded && "rotate-180",
                )}
              />
            </button>
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {expanded && !isCompact && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="overflow-hidden border-t border-border"
          >
            <div className="flex flex-col gap-2 p-2.5">
              {group.items.map((item, idx) => (
                <FileItemCard
                  key={item.id}
                  item={item}
                  view="list"
                  index={idx}
                  now={now}
                  highlighted={highlightedId === item.id}
                  onCopyLink={onCopyFile}
                  onDownload={onDownloadFile}
                  onTogglePin={onTogglePinFile}
                  onShare={onShareFile}
                  onQrCode={onQrFile}
                  onDelete={onDeleteFile}
                  onOpen={onOpenFile}
                  onMenuOpenChange={onMenuOpenChange}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
