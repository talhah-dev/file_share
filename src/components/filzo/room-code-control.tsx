"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Hash, Shuffle, X } from "lucide-react";
import { copyToClipboard } from "@/lib/filzo-utils";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

export interface RoomCodeControlProps {
  roomCode: string | null;
  onChangeRoom: (code: string | null) => void;
  onToast: (message: string, tone?: "default" | "success" | "destructive") => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

function generateShortCode(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function sanitizeRoomInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function RoomCodeControl({
  roomCode,
  onChangeRoom,
  onToast,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: RoomCodeControlProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === "function" ? next(open) : next;
    if (controlledOpen === undefined) setInternalOpen(resolved);
    onOpenChange?.(resolved);
  };
  const [draft, setDraft] = useState(roomCode ?? "");
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (evt: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(evt.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const applyCode = (raw: string) => {
    const cleaned = sanitizeRoomInput(raw);
    onChangeRoom(cleaned || null);
    setOpen(false);
    if (cleaned) onToast(`Joined room #${cleaned}`, "success");
    else onToast("Returned to main room");
  };

  const handleCopyRoomLink = async () => {
    if (!roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    const ok = await copyToClipboard(url.toString());
    if (ok) {
      setCopied(true);
      onToast("Room link copied", "success");
      window.setTimeout(() => setCopied(false), 1400);
    }
  };

  return (
    <div ref={wrapRef} className={cn("relative", hideTrigger && !open && "pointer-events-none")}>
      {!hideTrigger && (
        <button
          type="button"
          onClick={() => {
            setDraft(roomCode ?? "");
            setOpen((v) => !v);
          }}
          title={roomCode ? `Room #${roomCode} (click to change)` : "Join or create a custom room"}
          className={cn(
            "filzo-surface-interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
            roomCode
              ? "text-[#7c3aed] ring-1 ring-inset ring-primary/40 dark:text-[#e4cdff]"
              : "text-on-surface-variant",
          )}
        >
          <Hash className={cn("size-3.5", roomCode ? "text-primary" : "text-muted-foreground")} />
          <span className={cn("max-w-[96px] truncate", roomCode && "font-mono text-[12px]")}>
            {roomCode ?? "Room"}
          </span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className={cn(
              "filzo-panel absolute right-0 z-50 w-[264px] rounded-[14px] p-3",
              hideTrigger ? "top-2" : "top-11",
            )}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-foreground">
                Custom room
              </span>
              {roomCode && (
                <button
                  type="button"
                  onClick={() => applyCode("")}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
                >
                  <X className="size-3" />
                  Leave
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyCode(draft);
              }}
              className="flex flex-col gap-2"
            >
              <div className="flex items-center gap-1.5 rounded-[10px] bg-surface-container px-2.5 ring-1 ring-inset ring-border focus-within:ring-primary/45">
                <Hash className="size-3.5 shrink-0 text-on-surface-subtle" />
                <input
                  autoFocus
                  value={draft}
                  maxLength={32}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="e.g. team-42"
                  aria-label="Room code"
                  className="h-9 w-full bg-transparent font-mono text-[13px] text-foreground placeholder:text-on-surface-subtle outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const code = generateShortCode();
                    setDraft(code);
                    applyCode(code);
                  }}
                  title="Generate random room code"
                  aria-label="Generate random room code"
                  className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.08] hover:text-foreground"
                >
                  <Shuffle className="size-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="filzo-btn-primary inline-flex h-8 flex-1 cursor-pointer items-center justify-center rounded-[9px] text-[12.5px] font-semibold"
                >
                  {draft.trim() ? "Join room" : "Main room"}
                </button>

                {roomCode && (
                  <button
                    type="button"
                    onClick={handleCopyRoomLink}
                    title="Copy room link"
                    aria-label="Copy room link"
                    className="filzo-surface-interactive inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] text-on-surface-variant"
                  >
                    {copied ? (
                      <Check className="size-3.5 text-primary" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
