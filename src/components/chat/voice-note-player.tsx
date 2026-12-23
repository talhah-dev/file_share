"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const BAR_COUNT = 26;

function buildBarHeights(seed: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    hash ^= i * 2654435761;
    hash = Math.imul(hash, 1597334677);
    const normalized = ((hash >>> 0) % 1000) / 1000;
    // Shape slightly taller in the middle like natural speech
    const envelope = 0.65 + 0.35 * Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
    bars.push(Math.max(0.22, Math.min(1, (0.28 + normalized * 0.72) * envelope)));
  }
  return bars;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const m = Math.floor(whole / 60);
  const s = String(whole % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export interface VoiceNotePlayerProps {
  src: string;
  seed: string;
  durationMs: number | null;
  inverted?: boolean;
}

/**
 * Custom compact waveform voice note player that fits cleanly inside
 * Filzo chat bubbles without overflowing native browser `<audio>` controls.
 */
export function VoiceNotePlayer({
  src,
  seed,
  durationMs,
  inverted = false,
}: VoiceNotePlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    durationMs && durationMs > 0 ? durationMs / 1000 : 0,
  );

  const bars = useMemo(() => buildBarHeights(seed), [seed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };
    const onPause = () => setPlaying(false);
    const onPlay = () => setPlaying(true);

    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("durationchange", onLoaded);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);
    return () => {
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("durationchange", onLoaded);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="flex w-[224px] max-w-full items-center gap-2.5 sm:w-[256px]">
      <audio ref={audioRef} src={src} preload="metadata" className="hidden" />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={cn(
          "grid size-8 shrink-0 cursor-pointer place-items-center rounded-full outline-none transition-transform duration-150 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring",
          inverted
            ? "bg-white text-[#120f17] hover:bg-white/90"
            : "bg-primary text-primary-foreground hover:bg-[#b77afe]",
        )}
      >
        {playing ? (
          <Pause className="size-3.5 fill-current" />
        ) : (
          <Play className="size-3.5 translate-x-[1px] fill-current" />
        )}
      </button>

      <div
        role="slider"
        aria-label="Voice note progress"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        tabIndex={0}
        onClick={handleSeek}
        onKeyDown={(e) => {
          const audio = audioRef.current;
          if (!audio || duration <= 0) return;
          if (e.key === "ArrowRight") {
            audio.currentTime = Math.min(duration, audio.currentTime + 2);
          } else if (e.key === "ArrowLeft") {
            audio.currentTime = Math.max(0, audio.currentTime - 2);
          }
        }}
        className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-[2.5px] outline-none"
      >
        {bars.map((height, idx) => {
          const barRatio = (idx + 0.5) / bars.length;
          const active = barRatio <= progress;
          return (
            <span
              key={idx}
              style={{ height: `${Math.round(height * 100)}%` }}
              className={cn(
                "min-h-[4px] flex-1 rounded-full transition-colors duration-100",
                inverted
                  ? active
                    ? "bg-white"
                    : "bg-white/35"
                  : active
                    ? "bg-primary"
                    : "bg-foreground/25",
              )}
            />
          );
        })}
      </div>

      <span
        className={cn(
          "shrink-0 font-mono text-[9.5px] leading-none tabular-nums",
          inverted ? "text-white/80" : "text-on-surface-subtle",
        )}
      >
        {playing || currentTime > 0 ? formatTime(currentTime) : formatTime(duration)}
      </span>
    </div>
  );
}
