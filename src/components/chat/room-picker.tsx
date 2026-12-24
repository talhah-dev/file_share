"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Globe, Loader2, Lock, MapPin, Plus, Shield } from "lucide-react";
import {
  PrivateRoomModal,
  type PrivateRoomSummary,
} from "@/components/chat/private-room-modal";
import { Particles } from "@/components/ui/particles";
import { ThemeToggler } from "@/components/ui/theme-toggler";
import { useThemeMode } from "@/lib/hooks/use-theme-mode";
import { NEARBY_RADII, type ChatScope } from "@/lib/geo";
import { cn } from "@/lib/utils";

export interface RoomPickerProps {
  selectedRadius: number;
  onRadiusChange: (radius: number) => void;
  locating: boolean;
  locationError: string | null;
  onSelectRoom: (scope: ChatScope) => void;
  onEnterPrivateRoom: (room: PrivateRoomSummary) => void;
}

/**
 * 4-mode entry screen for /chat ordered:
 * 1. Nearby Area (default 500 m)
 * 2. Same IP
 * 3. Global
 * 4. Private Room (Create / Join with password)
 */
export function RoomPicker({
  selectedRadius,
  onRadiusChange,
  locating,
  locationError,
  onSelectRoom,
  onEnterPrivateRoom,
}: RoomPickerProps) {
  const [privateModalMode, setPrivateModalMode] = useState<"create" | "join" | null>(null);
  const theme = useThemeMode();

  return (
    <div className="relative min-h-dvh w-full overflow-hidden">
      <div className="pointer-events-none fixed inset-0 z-0">
        <Particles
          particleColors={
            theme === "dark"
              ? ["#FFFFFF", "#A963FE", "#FF9FFC"]
              : ["#141118", "#7C3AED"]
          }
          particleCount={200}
          particleSpread={10}
          speed={0.1}
          particleBaseSize={68}
          glow={0.35}
          twinkle={0.3}
          opacity={0.7}
          moveParticlesOnHover
          hoverEffect="parallax"
          clickBurst
          lightMode={theme !== "dark"}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-center justify-between">
        <Link
          href="/"
          className="filzo-surface-interactive inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium text-on-surface-variant"
        >
          <ArrowLeft className="size-3.5" />
          <span>Filzo</span>
        </Link>

        <ThemeToggler defaultTheme="dark" />
      </header>

      <main className="flex flex-1 flex-col justify-center py-8">
        <div className="mb-7 text-center">
          <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-foreground sm:text-[34px]">
            Choose a room
          </h1>
          <p className="mt-1.5 text-[14px] text-on-surface-subtle">
            Chats clear automatically every day at 12:00 AM UTC.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {/* 1. Nearby Area (distance / university campus, default 500 m) */}
          <div className="filzo-panel flex w-full flex-col gap-3.5 rounded-[16px] p-4 sm:p-5">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-primary/15 text-primary ring-1 ring-inset ring-primary/30">
                {locating ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <MapPin className="size-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                  Nearby Area
                </div>
                <p className="mt-0.5 text-[13px] text-on-surface-subtle">
                  Only people within your chosen distance. Exact location stays private.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {NEARBY_RADII.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => onRadiusChange(r.value)}
                    className={cn(
                      "h-7 cursor-pointer rounded-full px-2.5 font-mono text-[11px] font-medium transition-colors",
                      selectedRadius === r.value
                        ? "bg-primary/18 text-[#7c3aed] ring-1 ring-inset ring-primary/35 dark:text-[#e4cdff]"
                        : "bg-surface-container text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={locating}
                onClick={() => onSelectRoom("nearby")}
                className="filzo-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                {locating ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Locating…</span>
                  </>
                ) : (
                  <span>Enter room</span>
                )}
              </button>
            </div>

            {locationError && (
              <p className="rounded-[10px] bg-destructive/12 px-3 py-2 text-[12px] text-destructive">
                {locationError}
              </p>
            )}
          </div>

          {/* 2. Same IP */}
          <button
            type="button"
            onClick={() => onSelectRoom("same-ip")}
            className="filzo-panel group flex w-full cursor-pointer items-center gap-4 rounded-[16px] p-4 text-left transition-colors duration-150 hover:bg-surface-container-hover focus-visible:ring-2 focus-visible:ring-ring outline-none sm:p-5"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-surface-container text-primary ring-1 ring-inset ring-border transition-transform duration-150 group-hover:scale-105">
              <Shield className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                Same IP
              </div>
              <p className="mt-0.5 text-[13px] text-on-surface-subtle">
                Only people on the same Wi-Fi network.
              </p>
            </div>
          </button>

          {/* 3. Global */}
          <button
            type="button"
            onClick={() => onSelectRoom("global")}
            className="filzo-panel group flex w-full cursor-pointer items-center gap-4 rounded-[16px] p-4 text-left transition-colors duration-150 hover:bg-surface-container-hover focus-visible:ring-2 focus-visible:ring-ring outline-none sm:p-5"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-surface-container text-primary ring-1 ring-inset ring-border transition-transform duration-150 group-hover:scale-105">
              <Globe className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                Global
              </div>
              <p className="mt-0.5 text-[13px] text-on-surface-subtle">
                Chat openly with anyone worldwide.
              </p>
            </div>
          </button>

          {/* 4. Private Room (Create / Join with password) */}
          <div className="filzo-panel flex w-full flex-col gap-3.5 rounded-[16px] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-surface-container text-primary ring-1 ring-inset ring-border">
                <Lock className="size-5" />
              </span>
              <div className="min-w-0">
                <div className="text-[15.5px] font-semibold tracking-[-0.015em] text-foreground">
                  Private Room
                </div>
                <p className="mt-0.5 text-[13px] text-on-surface-subtle">
                  Create or join a password-protected room.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 pl-[60px] sm:pl-0">
              <button
                type="button"
                onClick={() => setPrivateModalMode("join")}
                className="filzo-surface-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-medium text-on-surface-variant"
              >
                Join
              </button>
              <button
                type="button"
                onClick={() => setPrivateModalMode("create")}
                className="filzo-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-semibold"
              >
                <Plus className="size-3.5" />
                Create
              </button>
            </div>
          </div>
        </div>
      </main>

      <PrivateRoomModal
        mode={privateModalMode}
        onClose={() => setPrivateModalMode(null)}
        onSwitchMode={setPrivateModalMode}
        onEnterRoom={onEnterPrivateRoom}
      />
      </div>
    </div>
  );
}
