"use client";

import React from "react";
import { motion } from "motion/react";
import { FileText, FolderOpen, RefreshCw, Shield, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FilzoTab } from "@/types/filzo";

export interface FilzoToolbarProps {
  activeTab: FilzoTab;
  onTabChange: (tab: FilzoTab) => void;
  textCount: number;
  fileCount: number;
  onlySameIp: boolean;
  onToggleSameIp: (checked: boolean) => void;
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
  userIp,
  isRefreshing,
  onRefresh,
}: FilzoToolbarProps) {
  const counts: Record<FilzoTab, number> = {
    text: textCount,
    files: fileCount,
  };

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Controls: on mobile shown above tabs (space-between), on desktop right side */}
      <div className="order-1 flex w-full items-center justify-between gap-2 sm:order-2 sm:w-auto sm:justify-end">
        <label
          title={onlySameIp ? `Only visible on ${userIp}` : "Shared globally (toggle for same Wi-Fi IP only)"}
          className={cn(
            "filzo-surface-interactive inline-flex h-9 cursor-pointer items-center gap-2.5 rounded-full px-3 text-[12.5px] font-medium select-none",
            onlySameIp ? "text-foreground ring-1 ring-inset ring-primary/40" : "text-on-surface-variant",
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            {onlySameIp ? (
              <Shield className="size-3.5 text-primary" />
            ) : (
              <Globe className="size-3.5 text-muted-foreground" />
            )}
            <span>Only same IP</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={onlySameIp}
            aria-checked={onlySameIp}
            onChange={(e) => onToggleSameIp(e.target.checked)}
            className="peer sr-only"
          />
          <span
            data-checked={onlySameIp}
            className="filzo-switch-track peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
            aria-hidden="true"
          >
            <span className="filzo-switch-thumb" />
          </span>
        </label>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh list"
          title="Refresh"
          className="filzo-surface-interactive inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-on-surface-variant outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          <RefreshCw
            className={cn("size-3.5 transition-transform duration-300", isRefreshing && "animate-spin text-primary")}
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>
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
                active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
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
