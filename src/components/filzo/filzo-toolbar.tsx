"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  FileText,
  FolderOpen,
  Globe,
  Hash,
  MessageCircle,
  RefreshCw,
  Shield,
} from "lucide-react";
import {
  OverflowActions,
  type OverflowActionItem,
} from "@/components/ui/overflow-actions";
import type { PrivateRoomSummary } from "@/components/chat/private-room-modal";
import { RoomCodeControl } from "@/components/filzo/room-code-control";
import { cn } from "@/lib/utils";
import type { FilzoTab } from "@/types/filzo";

export interface FilzoToolbarProps {
  activeTab: FilzoTab;
  onTabChange: (tab: FilzoTab) => void;
  textCount: number;
  fileCount: number;
  onlySameIp: boolean;
  onToggleSameIp: (checked: boolean) => void;
  roomCode: string | null;
  roomName?: string | null;
  onEnterRoom: (room: PrivateRoomSummary | null) => void;
  onToast: (message: string, tone?: "default" | "success" | "destructive") => void;
  unreadChatCount?: number;
  onOpenChat?: () => void;
  userIp: string;
  isRefreshing: boolean;
  onRefresh: () => void;
}

const TABS: { id: FilzoTab; label: string; icon: React.ElementType }[] = [
  { id: "text", label: "Text", icon: FileText },
  { id: "files", label: "Files", icon: FolderOpen },
];

export function FilzoToolbar({
  activeTab,
  onTabChange,
  textCount,
  fileCount,
  onlySameIp,
  onToggleSameIp,
  roomCode,
  roomName,
  onEnterRoom,
  onToast,
  unreadChatCount = 0,
  onOpenChat,
  isRefreshing,
  onRefresh,
}: FilzoToolbarProps) {
  const router = useRouter();
  const [actionsExpanded, setActionsExpanded] = useState(false);
  const [roomOpen, setRoomOpen] = useState(false);

  const counts: Record<FilzoTab, number> = {
    text: textCount,
    files: fileCount,
  };

  const primaryActions = useMemo<OverflowActionItem[]>(
    () => [
      {
        id: "same-ip",
        ariaLabel: onlySameIp ? "Same IP: on" : "Same IP: off",
        icon: onlySameIp ? (
          <Shield className="size-3.5 text-primary" />
        ) : (
          <Globe className="size-3.5" />
        ),
        label: (
          <span className="inline-flex items-center gap-2">
            <span
              className={cn(
                onlySameIp
                  ? "text-[#7c3aed] dark:text-[#e4cdff]"
                  : "text-on-surface-variant",
              )}
            >
              Same IP
            </span>
            <span
              data-checked={onlySameIp}
              aria-hidden="true"
              className="filzo-switch-track"
            >
              <span className="filzo-switch-thumb" />
            </span>
          </span>
        ),
        onClick: () => onToggleSameIp(!onlySameIp),
      },
      {
        id: "refresh",
        ariaLabel: "Refresh",
        label: <span className="hidden sm:inline">Refresh</span>,
        disabled: isRefreshing,
        icon: (
          <RefreshCw
            className={cn(
              "size-3.5 transition-transform duration-300",
              isRefreshing && "animate-spin",
            )}
          />
        ),
        onClick: onRefresh,
      },
    ],
    [onlySameIp, onToggleSameIp, isRefreshing, onRefresh],
  );

  const overflowActions = useMemo<OverflowActionItem[]>(
    () => [
      {
        id: "room",
        label: (
          <span
            className={cn(
              roomCode && "text-[#7c3aed] dark:text-[#e4cdff]",
            )}
          >
            {roomCode ? roomName || "Private" : "Room"}
          </span>
        ),
        ariaLabel: roomCode ? `Room ${roomName || "Private"}` : "Private room",
        icon: <Hash className={cn("size-3.5", roomCode && "text-primary")} />,
        onClick: () => setRoomOpen((v) => !v),
      },
      {
        id: "chat",
        label: (
          <span className="inline-flex items-center gap-1.5">
            <span>Chat</span>
            {unreadChatCount > 0 && (
              <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold leading-4 text-primary-foreground">
                {unreadChatCount > 99 ? "99+" : unreadChatCount}
              </span>
            )}
          </span>
        ),
        ariaLabel:
          unreadChatCount > 0
            ? `Open chat rooms (${unreadChatCount} unread)`
            : "Open chat rooms",
        icon: (
          <span className="relative inline-flex">
            <MessageCircle className="size-3.5" />
            {unreadChatCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 size-2 animate-pulse rounded-full bg-emerald-500"
              />
            )}
          </span>
        ),
        onClick: () => {
          onOpenChat?.();
          router.push("/chat");
        },
      },
    ],
    [roomCode, roomName, router, unreadChatCount, onOpenChat],
  );

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Right-side connected action rail: Only same IP toggle + Refresh always shown, Room + Chat spring open */}
      <div className="relative order-1 flex w-full flex-col items-end sm:order-2 sm:w-auto">
        <div className="relative inline-flex">
          <OverflowActions
            size="sm"
            primaryActions={primaryActions}
            overflowActions={overflowActions}
            expanded={actionsExpanded}
            onExpandedChange={setActionsExpanded}
            openLabel="More actions"
            closeLabel="Hide actions"
            classNames={{
              track: "filzo-surface border-border/80 bg-surface-container-low/90",
              action: "cursor-pointer font-medium",
              toggle: "cursor-pointer",
            }}
          />
          {unreadChatCount > 0 && !actionsExpanded && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0.5 top-0.5 size-2.5 animate-pulse rounded-full bg-emerald-500 ring-2 ring-background"
            />
          )}
        </div>

        <div className="relative w-full">
          <RoomCodeControl
            roomCode={roomCode}
            roomName={roomName}
            onEnterRoom={onEnterRoom}
            onToast={onToast}
            open={roomOpen}
            onOpenChange={setRoomOpen}
            hideTrigger
          />
        </div>
      </div>

      {/* Two-tab switcher: on mobile full-width below controls, on desktop left side */}
      <div
        role="tablist"
        aria-label="Share mode"
        className="filzo-surface relative order-2 grid w-full grid-cols-2 items-center gap-1 rounded-[13px] p-1 sm:order-1 sm:inline-flex sm:w-fit"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "relative inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3.5 text-[13.5px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="filzo-main-tab-pill"
                  transition={{ type: "spring", stiffness: 480, damping: 34 }}
                  className="absolute inset-0 rounded-[10px] bg-primary"
                />
              )}
              <Icon className="relative z-10 size-3.5" strokeWidth={2} />
              <span className="relative z-10">{tab.label}</span>
              <span
                className={cn(
                  "relative z-10 rounded-full px-1.5 py-px font-mono text-[10.5px] leading-4",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-white/[0.06] text-on-surface-subtle",
                )}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
