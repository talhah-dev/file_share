"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Shuffle,
  X,
} from "lucide-react";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

export interface PrivateRoomSummary {
  id: string;
  name: string;
  createdAt: number;
  expiresAt: number;
}

const ROOM_NAME_PRESETS = [
  "Room 101",
  "Room 102",
  "Room 103",
  "Room 201",
  "Room 202",
  "Room 203",
  "Level 1",
  "Level 2",
  "Level 3",
  "Level 4",
  "Level 5",
];

function generateRoomPassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function pickRandomPreset(current?: string): string {
  const pool = ROOM_NAME_PRESETS.filter((name) => name !== current);
  return pool[Math.floor(Math.random() * pool.length)] ?? "Room 101";
}

export interface PrivateRoomModalProps {
  mode: "create" | "join" | null;
  kind?: "chat" | "share";
  onClose: () => void;
  onSwitchMode: (mode: "create" | "join") => void;
  onEnterRoom: (room: PrivateRoomSummary) => void;
}

export function PrivateRoomModal({
  mode,
  kind = "chat",
  onClose,
  onSwitchMode,
  onEnterRoom,
}: PrivateRoomModalProps) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rooms, setRooms] = useState<PrivateRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<PrivateRoomSummary | null>(null);
  const [joinPassword, setJoinPassword] = useState("");

  const fetchRooms = async () => {
    setLoadingRooms(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/rooms?kind=${kind}`);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to load rooms");
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load rooms");
    } finally {
      setLoadingRooms(false);
    }
  };

  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    if (mode) {
      setError(null);
      setSelectedRoom(null);
      setJoinPassword("");
      if (mode === "create") {
        setName("");
        setPassword("");
      }
    }
  }

  useEffect(() => {
    if (mode !== "join") return;
    let active = true;
    const t = window.setTimeout(() => {
      if (active) fetchRooms();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [mode]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onClose]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPw = password.trim();
    if (trimmedName.length < 2) {
      setError("Enter a room name (at least 2 characters).");
      return;
    }
    if (trimmedPw.length < 2) {
      setError("Enter a password (at least 2 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/chat/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, name: trimmedName, password: trimmedPw }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to create room");
      onEnterRoom(data.room as PrivateRoomSummary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    const trimmedPw = joinPassword.trim();
    if (!trimmedPw) {
      setError("Enter the room password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/rooms/${selectedRoom.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: trimmedPw }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Incorrect password");
      onEnterRoom(data.room as PrivateRoomSummary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {mode && (
        <motion.div
          key="private-room-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#09080b]/65 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={mode === "create" ? "Create private room" : "Join private room"}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className="filzo-panel w-full max-w-[440px] overflow-hidden rounded-[18px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
              <div className="flex items-center gap-2">
                {selectedRoom && mode === "join" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoom(null);
                      setJoinPassword("");
                      setError(null);
                    }}
                    aria-label="Back to rooms list"
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-surface-container text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="size-3.5" />
                  </button>
                )}
                <Lock className="size-4 text-primary" />
                <h2 className="text-[15px] font-semibold text-foreground">
                  {mode === "create"
                    ? "Create private room"
                    : selectedRoom
                      ? selectedRoom.name
                      : "Join private room"}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-surface-container text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4">
              {mode === "create" ? (
                <form
                  onSubmit={handleCreate}
                  autoComplete="off"
                  className="flex flex-col gap-3.5"
                >
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-on-surface-subtle">
                      Room name
                    </label>
                    <div className="flex items-center gap-1.5 rounded-[11px] bg-surface-container px-3 ring-1 ring-inset ring-border focus-within:ring-primary/45">
                      <input
                        type="text"
                        name="filzo_room_label"
                        autoComplete="off"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        spellCheck={false}
                        readOnly
                        onFocus={(e) => {
                          e.currentTarget.readOnly = false;
                        }}
                        value={name}
                        maxLength={40}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter room name"
                        className="h-10 w-full bg-transparent text-[14px] text-foreground placeholder:text-on-surface-subtle outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setName((curr) => pickRandomPreset(curr))}
                        title="Shuffle room name"
                        aria-label="Shuffle room name"
                        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/[0.08] hover:text-foreground"
                      >
                        <Shuffle className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-on-surface-subtle">
                      Password
                    </label>
                    <div className="flex items-center gap-1.5 rounded-[11px] bg-surface-container px-3 ring-1 ring-inset ring-border focus-within:ring-primary/45">
                      <KeyRound className="size-3.5 shrink-0 text-on-surface-subtle" />
                      <input
                        type={showPassword ? "text" : "password"}
                        name="filzo_room_key"
                        autoComplete="new-password"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        readOnly
                        onFocus={(e) => {
                          e.currentTarget.readOnly = false;
                        }}
                        value={password}
                        maxLength={64}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="h-10 w-full bg-transparent font-mono text-[14px] text-foreground placeholder:text-on-surface-subtle outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.08] hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPassword(generateRoomPassword());
                          setShowPassword(true);
                        }}
                        title="Generate random password"
                        aria-label="Generate random password"
                        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.08] hover:text-foreground"
                      >
                        <Shuffle className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p className="rounded-[10px] bg-destructive/12 px-3 py-2 text-[12px] text-destructive">
                      {error}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSwitchMode("join")}
                      className="cursor-pointer text-[12.5px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      Join existing room
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="filzo-btn-primary inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="size-3.5 animate-spin" />}
                      <span>Create & enter</span>
                    </button>
                  </div>
                </form>
              ) : selectedRoom ? (
                <form
                  onSubmit={handleJoin}
                  autoComplete="off"
                  className="flex flex-col gap-3.5"
                >
                  <p className="text-[13px] text-on-surface-subtle">
                    Enter the password to join{" "}
                    <span className="font-medium text-foreground">{selectedRoom.name}</span>.
                  </p>

                  <div className="flex items-center gap-1.5 rounded-[11px] bg-surface-container px-3 ring-1 ring-inset ring-border focus-within:ring-primary/45">
                    <KeyRound className="size-3.5 shrink-0 text-on-surface-subtle" />
                    <input
                      autoFocus
                      type={showPassword ? "text" : "password"}
                      name="filzo_join_key"
                      autoComplete="new-password"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      readOnly
                      onFocus={(e) => {
                        e.currentTarget.readOnly = false;
                      }}
                      value={joinPassword}
                      maxLength={64}
                      onChange={(e) => setJoinPassword(e.target.value)}
                      placeholder="Room password"
                      className="h-10 w-full bg-transparent font-mono text-[14px] text-foreground placeholder:text-on-surface-subtle outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.08] hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </button>
                  </div>

                  {error && (
                    <p className="rounded-[10px] bg-destructive/12 px-3 py-2 text-[12px] text-destructive">
                      {error}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="filzo-btn-primary inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="size-3.5 animate-spin" />}
                      <span>Unlock & enter</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-on-surface-subtle">
                      Available rooms ({rooms.length})
                    </span>
                    <button
                      type="button"
                      onClick={fetchRooms}
                      disabled={loadingRooms}
                      aria-label="Refresh rooms"
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-surface-container px-2.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      <RefreshCw className={cn("size-3", loadingRooms && "animate-spin")} />
                      Refresh
                    </button>
                  </div>

                  {error && (
                    <p className="rounded-[10px] bg-destructive/12 px-3 py-2 text-[12px] text-destructive">
                      {error}
                    </p>
                  )}

                  {loadingRooms ? (
                    <div className="flex items-center justify-center py-8 text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />
                    </div>
                  ) : rooms.length === 0 ? (
                    <div className="flex flex-col items-center gap-2.5 rounded-[12px] bg-surface-container/60 py-8 text-center">
                      <p className="text-[13px] text-on-surface-subtle">
                        No private rooms yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => onSwitchMode("create")}
                        className="filzo-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-semibold"
                      >
                        <Plus className="size-3.5" />
                        Create one
                      </button>
                    </div>
                  ) : (
                    <div className="flex max-h-[260px] flex-col gap-1.5 overflow-y-auto pr-0.5">
                      {rooms.map((room) => (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => {
                            setSelectedRoom(room);
                            setJoinPassword("");
                            setError(null);
                          }}
                          className="filzo-surface-interactive flex w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] px-3.5 py-2.5 text-left"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Lock className="size-3.5 shrink-0 text-primary" />
                            <span className="truncate text-[14px] font-medium text-foreground">
                              {room.name}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11.5px] font-medium text-on-surface-subtle">
                            Enter →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-end border-t border-border pt-2.5">
                    <button
                      type="button"
                      onClick={() => onSwitchMode("create")}
                      className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-primary hover:underline"
                    >
                      <Plus className="size-3.5" />
                      Create new room
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
