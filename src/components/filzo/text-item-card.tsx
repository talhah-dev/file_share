"use client";

import React from "react";
import { Pin, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ItemActions } from "@/components/filzo/item-actions";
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
  onDelete,
  onOpen,
  onMenuOpenChange,
}: TextItemCardProps) {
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
        isCard && "min-h-[144px] flex-col justify-between gap-4 p-4",
        isPack && "h-[208px] flex-col justify-between gap-3 p-4",
        !isCard && !isPack && "items-center justify-between gap-3 px-4 py-3",
      )}
    >
      <div className={cn("min-w-0 flex-1", isCard && "w-full", isPack && "w-full")}>
        <p
          className={cn(
            "break-words text-[14.5px] leading-[1.55] text-foreground select-text",
            isPack ? "line-clamp-5" : isCard ? "line-clamp-3" : "line-clamp-2",
          )}
        >
          {item.content}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-on-surface-subtle">
          <span>{formatRelativeTime(item.createdAt, now)}</span>
          {item.pinned && (
            <Badge
              variant="default"
              title="Pinned"
              aria-label="Pinned"
              className="ml-0.5 size-5 justify-center p-0"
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
            onDelete={() => onDelete(item.id)}
            onOpen={() => onOpen(item)}
            onMenuOpenChange={(open) => onMenuOpenChange(item.id, open)}
          />
        </div>
      )}
    </article>
  );
}
