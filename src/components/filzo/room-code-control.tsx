"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Lock, LogOut, Plus } from "lucide-react";
import {
  PrivateRoomModal,
  type PrivateRoomSummary,
} from "@/components/chat/private-room-modal";
import { EASE_OUT } from "@/lib/ease";

export interface RoomCodeControlProps {
  roomCode: string | null;
  roomName?: string | null;
  onEnterRoom: (room: PrivateRoomSummary | null) => void;
  onToast: (message: string, tone?: "default" | "success" | "destructive") => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export function RoomCodeControl({
  roomCode,
  roomName,
  onEnterRoom,
  onToast,
  open: controlledOpen,
  onOpenChange,
}: RoomCodeControlProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "join" | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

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

  return (
    <>
      <div ref={wrapRef} className="relative">
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="filzo-panel absolute right-0 top-2 z-50 w-[236px] rounded-[14px] p-2.5"
            >
              <div className="mb-2 flex items-center gap-2 px-1">
                <Lock className="size-3.5 text-primary" />
                <span className="truncate text-[12.5px] font-semibold text-foreground">
                  {roomCode ? roomName || "Private room" : "Private room"}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setModalMode("join");
                  }}
                  className="filzo-surface-interactive flex h-9 w-full cursor-pointer items-center justify-center rounded-[10px] text-[12.5px] font-medium text-on-surface-variant"
                >
                  Join room
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setModalMode("create");
                  }}
                  className="filzo-btn-primary flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-semibold"
                >
                  <Plus className="size-3.5" />
                  Create room
                </button>
                {roomCode && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onEnterRoom(null);
                      onToast("Returned to main room");
                    }}
                    className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/15"
                  >
                    <LogOut className="size-3.5" />
                    Leave room
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <PrivateRoomModal
        kind="share"
        mode={modalMode}
        onClose={() => setModalMode(null)}
        onSwitchMode={setModalMode}
        onEnterRoom={(room) => {
          onEnterRoom(room);
          onToast(`Entered ${room.name}`, "success");
        }}
      />
    </>
  );
}
