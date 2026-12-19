"use client";

import React, { useState } from "react";
import {
  Copy,
  Check,
  Pin,
  PinOff,
  Share2,
  Trash2,
  Download,
  Maximize2,
  QrCode,
} from "lucide-react";
import {
  DropdownMenu5,
  type DropdownMenu5Item,
} from "@/components/ui/dropdown-menu-5";
import { cn } from "@/lib/utils";

export interface ItemActionsProps {
  pinned: boolean;
  side?: "top" | "bottom";
  copyLabel?: string;
  onCopy: () => void;
  onTogglePin: () => void;
  onShare: () => void;
  onQrCode: () => void;
  onDelete: () => void;
  onOpen?: () => void;
  onDownload?: () => void;
  onMenuOpenChange?: (open: boolean) => void;
}

/**
 * Paired item actions:
 * - On files: standalone Download + Copy buttons beside the `+` dropdown menu.
 * - On text: standalone Copy button beside the `+` dropdown menu.
 * - Inside `+`: Open (text only), Pin/Unpin, Share, Delete.
 */
export function ItemActions({
  pinned,
  side = "bottom",
  copyLabel = "Copy",
  onCopy,
  onTogglePin,
  onShare,
  onQrCode,
  onDelete,
  onOpen,
  onDownload,
  onMenuOpenChange,
}: ItemActionsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopy();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDownload?.();
  };

  const menuItems: DropdownMenu5Item[] = [
    ...(onOpen && !onDownload
      ? [
          {
            id: "open",
            label: "Open",
            icon: <Maximize2 />,
            iconHoverClassName: "group-data-[highlighted]:scale-110",
            onSelect: onOpen,
          },
        ]
      : []),
    {
      id: "pin",
      label: pinned ? "Unpin" : "Pin",
      icon: pinned ? <PinOff /> : <Pin />,
      iconHoverClassName: "group-data-[highlighted]:scale-110 group-data-[highlighted]:-rotate-12",
      onSelect: onTogglePin,
    },
    {
      id: "share",
      label: "Share",
      icon: <Share2 />,
      iconHoverClassName: "group-data-[highlighted]:translate-x-0.5 group-data-[highlighted]:scale-105",
      onSelect: onShare,
    },
    {
      id: "qr-code",
      label: "QR code",
      icon: <QrCode />,
      iconHoverClassName: "group-data-[highlighted]:scale-110",
      onSelect: onQrCode,
    },
    {
      id: "delete",
      label: "Delete",
      icon: <Trash2 />,
      variant: "destructive",
      separatorBefore: true,
      onSelect: onDelete,
    },
  ];

  return (
    <div className="relative flex shrink-0 items-center gap-1.5">
      {onDownload && (
        <button
          type="button"
          onClick={handleDownload}
          aria-label="Download file"
          title="Download"
          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-surface-container text-on-surface-variant outline-none ring-1 ring-inset ring-border-strong transition-colors duration-150 hover:bg-surface-container-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Download className="size-3.5" />
        </button>
      )}

      <button
        type="button"
        onClick={handleCopy}
        aria-label={copyLabel}
        title={copied ? "Copied" : copyLabel}
        className={cn(
          "inline-flex size-8 cursor-pointer items-center justify-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
          copied
            ? "bg-primary/20 text-[#7c3aed] ring-1 ring-inset ring-primary/40 dark:text-[#e4cdff]"
            : "bg-surface-container text-on-surface-variant ring-1 ring-inset ring-border-strong hover:bg-surface-container-hover hover:text-foreground",
        )}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>

      <DropdownMenu5
        items={menuItems}
        side={side}
        align="end"
        onOpenChange={onMenuOpenChange}
      />
    </div>
  );
}
