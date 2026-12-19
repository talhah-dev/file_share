"use client";

import React, { useMemo } from "react";
import { Braces, Code2, ExternalLink, Link2, Pin, Shield, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ItemActions } from "@/components/filzo/item-actions";
import { detectTextContent } from "@/lib/content-detect";
import { formatRelativeTime } from "@/lib/filzo-utils";
import { cn } from "@/lib/utils";
import type { SharedTextItem, ViewMode } from "@/types/filzo";

export interface TextItemCardProps {
  item: SharedTextItem;
  view: ViewMode;
  index: number;
  now: number | null;
  highlighted?: boolean;
  onCopy: (item: SharedTextItem) => void;
  onTogglePin: (id: string) => void;
  onShare: (item: SharedTextItem) => void;
  onQrCode: (item: SharedTextItem) => void;
  onDelete: (id: string) => void;
  onOpen: (item: SharedTextItem) => void;
  onMenuOpenChange: (id: string, open: boolean) => void;
}

export function TextItemCard({
  item,
  view,
  index,
  now,
  highlighted = false,
  onCopy,
  onTogglePin,
  onShare,
  onQrCode,
  onDelete,
  onOpen,
  onMenuOpenChange,
}: TextItemCardProps) {
  const isCard = view === "card";
  const isPack = view === "pack";
  const menuSide = index < 2 && view !== "pack" ? "bottom" : "top";

  const detected = useMemo(() => detectTextContent(item.content), [item.content]);
  const isCodeLike = detected.kind === "code" || detected.kind === "json";
  const linkInfo =
    detected.kind === "link" && detected.url && detected.hostname
      ? { url: detected.url, hostname: detected.hostname }
      : detected.inlineUrl ?? null;

  return (
    <article
      onClick={() => onOpen(item)}
      className={cn(
        "group relative flex cursor-pointer overflow-visible rounded-[14px] transition-colors duration-150",
        item.pinned
          ? "bg-item-bg-pinned ring-1 ring-inset ring-primary/30 hover:bg-item-bg-pinned-hover"
          : "bg-item-bg ring-1 ring-inset ring-border hover:bg-item-bg-hover",
        highlighted && "ring-2 ring-inset ring-primary",
        isCard && "min-h-[144px] flex-col justify-between gap-4 p-4",
        isPack && "h-[208px] flex-col justify-between gap-3 p-4",
        !isCard && !isPack && "items-center justify-between gap-3 px-4 py-3",
      )}
    >
      <div className={cn("min-w-0 flex-1", (isCard || isPack) && "w-full")}>
        <p
          className={cn(
            "break-words text-foreground select-text",
            isCodeLike
              ? "rounded-[9px] bg-black/[0.04] px-2.5 py-1.5 font-mono text-[13px] leading-[1.55] ring-1 ring-inset ring-border dark:bg-black/25"
              : "text-[14.5px] leading-[1.55]",
            detected.kind === "link" && "font-mono text-[13.5px] text-primary",
            isPack ? "line-clamp-5" : isCard ? "line-clamp-3" : "line-clamp-2",
          )}
        >
          {item.content}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-on-surface-subtle">
          <span>{formatRelativeTime(item.createdAt, now)}</span>

          {detected.kind === "link" && (
            <Badge
              variant="muted"
              title="Link"
              aria-label="Link"
              className="size-5 justify-center p-0"
            >
              <Link2 className="size-2.5" />
            </Badge>
          )}
          {detected.kind === "json" && (
            <Badge
              variant="muted"
              title="JSON"
              aria-label="JSON"
              className="size-5 justify-center p-0"
            >
              <Braces className="size-2.5" />
            </Badge>
          )}
          {detected.kind === "code" && (
            <Badge
              variant="muted"
              title={detected.language === "shell" ? "Command" : "Code"}
              aria-label={detected.language === "shell" ? "Command" : "Code"}
              className="size-5 justify-center p-0"
            >
              {detected.language === "shell" ? (
                <Terminal className="size-2.5" />
              ) : (
                <Code2 className="size-2.5" />
              )}
            </Badge>
          )}

          {item.pinned && (
            <Badge
              variant="default"
              title="Pinned"
              aria-label="Pinned"
              className="size-5 justify-center p-0"
            >
              <Pin className="size-2.5" />
            </Badge>
          )}
          {item.sameIpOnly && (
            <Badge
              variant="secondary"
              title="Same IP only"
              aria-label="Same IP only"
              className="size-5 justify-center p-0"
            >
              <Shield className="size-2.5" />
            </Badge>
          )}

          {linkInfo && !isPack && (
            <a
              href={linkInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Open ${linkInfo.hostname}`}
              className="inline-flex h-5 items-center gap-1 rounded-full bg-primary/12 px-2 text-[10.5px] font-medium text-[#7c3aed] ring-1 ring-inset ring-primary/25 transition-colors hover:bg-primary/20 dark:text-[#d9b8ff]"
            >
              <span className="max-w-[140px] truncate">{linkInfo.hostname}</span>
              <ExternalLink className="size-2.5 shrink-0" />
            </a>
          )}
        </div>
      </div>

      {!isPack && (
        <div
          className={cn(
            "flex shrink-0 items-center",
            isCard ? "w-full justify-end border-t border-border pt-2.5" : "justify-end",
          )}
        >
          <ItemActions
            pinned={item.pinned}
            side={menuSide}
            copyLabel="Copy text"
            onCopy={() => onCopy(item)}
            onTogglePin={() => onTogglePin(item.id)}
            onShare={() => onShare(item)}
            onQrCode={() => onQrCode(item)}
            onDelete={() => onDelete(item.id)}
            onOpen={() => onOpen(item)}
            onMenuOpenChange={(open) => onMenuOpenChange(item.id, open)}
          />
        </div>
      )}
    </article>
  );
}
