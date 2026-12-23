"use client";

import { ArrowUp, Check, Mic, Trash2 } from "lucide-react";
import {
  type AnimationPlaybackControls,
  animate,
  isMotionValue,
  type MotionValue,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { type ComponentProps, useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconSwap } from "@/components/agents/icon-swap";
import { EASE_OUT, SPRING_PRESS } from "@/lib/ease";
import { cn } from "@/lib/utils";

export interface VoiceNoteProps extends Omit<ComponentProps<"div">, "children" | "onSubmit"> {
  level?: number | MotionValue<number>;
  onRecordStart?: () => void;
  onDiscard?: () => void;
  onSend?: (durationMs: number) => void;
  onRecordingChange?: (recording: boolean) => void;
  maxDuration?: number;
  disabled?: boolean;
}

const RADIUS = 20;
const BARS = 56;
const SAMPLE_MS = 90;
const BAR_STEP = 5;
const SMOOTHING = 0.6;
const BAR_IN = { duration: 0.14, ease: EASE_OUT } as const;

type Sample = { id: number; value: number };

function emptyWave(): Sample[] {
  return Array.from({ length: BARS }, (_, id) => ({ id, value: 0 }));
}

const SENT_MS = 1200;
const CONTENT_IN = { duration: 0.2, ease: EASE_OUT, delay: 0.08 } as const;
const CONTENT_OUT = { duration: 0.1, ease: EASE_OUT } as const;
const ICON_IN = { duration: 0.16, ease: EASE_OUT, delay: 0.06 } as const;
const OPEN_BOUNCE = { type: "spring", duration: 0.55, bounce: 0.34 } as const;
const CLOSE_BOUNCE = { type: "spring", duration: 0.5, bounce: 0.25 } as const;
const OVERSHOOT = 16;

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Voice Note (beUI)
 * Mic button that springs outward into a recording bar with discard, timer,
 * live waveform, and send button. Recording itself is owned by the parent.
 */
export function VoiceNote({
  level,
  onRecordStart,
  onDiscard,
  onSend,
  onRecordingChange,
  maxDuration = 120,
  disabled = false,
  className,
  ...props
}: VoiceNoteProps) {
  const reduce = useReducedMotion() ?? false;
  const [recording, setRecording] = useState(false);
  const [barShown, setBarShown] = useState(false);
  const [sent, setSent] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [samples, setSamples] = useState<Sample[]>(emptyWave);
  const sampleId = useRef(BARS);
  const smoothed = useRef(0);
  const scroll = useMotionValue(0);
  const startedAt = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const micRef = useRef<HTMLButtonElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const morph = useRef<AnimationPlaybackControls | undefined>(undefined);
  const latest = useRef({ level, onSend, maxDuration });

  useLayoutEffect(() => {
    latest.current = { level, onSend, maxDuration };
  });

  const inset = useMotionValue(10_000);
  const frameClip = useMotionTemplate`inset(0 ${inset}px round ${RADIUS}px)`;
  const surfaceClip = useMotionTemplate`inset(0 ${inset}px round ${RADIUS - 1}px)`;
  const closed = () =>
    Math.max(0, (rootRef.current?.offsetWidth ?? 0) / 2 + OVERSHOOT - RADIUS);

  const start = () => {
    if (disabled || recording) return;
    startedAt.current = performance.now();
    setElapsed(0);
    setSamples(emptyWave());
    smoothed.current = 0;
    setSent(false);
    setRecording(true);
    setBarShown(true);
    onRecordingChange?.(true);
    onRecordStart?.();
    morph.current?.stop();
    if (reduce) {
      inset.set(OVERSHOOT);
    } else {
      if (!barShown) inset.set(closed());
      morph.current = animate(inset, OVERSHOOT, OPEN_BOUNCE);
    }
  };

  const fold = () => {
    morph.current?.stop();
    if (reduce) {
      inset.set(closed());
      setBarShown(false);
      onRecordingChange?.(false);
      return;
    }
    morph.current = animate(inset, closed(), {
      ...CLOSE_BOUNCE,
      onComplete: () => {
        setBarShown(false);
        onRecordingChange?.(false);
      },
    });
  };

  const stop = (send: boolean) => {
    if (!recording) return;
    setRecording(false);
    fold();
    if (send) {
      latest.current.onSend?.(performance.now() - startedAt.current);
      setSent(true);
    } else {
      onDiscard?.();
    }
  };

  const stopRef = useRef(stop);
  useLayoutEffect(() => {
    stopRef.current = stop;
  });

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const { level: input, maxDuration: limit } = latest.current;
      const raw =
        input === undefined
          ? 0.12 + Math.random() * 0.14
          : isMotionValue(input)
            ? input.get()
            : input;
      smoothed.current += (Math.max(0, Math.min(1, raw)) - smoothed.current) * SMOOTHING;
      const id = sampleId.current++;
      setSamples((current) => [...current.slice(1), { id, value: smoothed.current }]);
      if (!reduce) {
        scroll.set(BAR_STEP);
        animate(scroll, 0, { duration: SAMPLE_MS / 1000, ease: "linear" });
      }
      const now = performance.now() - startedAt.current;
      setElapsed(now);
      if (limit !== undefined && now >= limit * 1000) stopRef.current(true);
    }, SAMPLE_MS);
    return () => window.clearInterval(timer);
  }, [recording, reduce, scroll]);

  useEffect(() => {
    if (recording) sendRef.current?.focus({ preventScroll: true });
  }, [recording]);

  const wasShown = useRef(false);
  useEffect(() => {
    if (wasShown.current && !barShown) micRef.current?.focus({ preventScroll: true });
    wasShown.current = barShown;
  }, [barShown]);

  useEffect(() => {
    if (!sent) return;
    const timer = window.setTimeout(() => setSent(false), SENT_MS);
    return () => window.clearTimeout(timer);
  }, [sent]);

  useEffect(() => () => morph.current?.stop(), []);

  return (
    <div
      ref={rootRef}
      data-state={recording ? "recording" : sent ? "sent" : "idle"}
      className={cn(
        "relative flex h-10 justify-center",
        barShown ? "w-full" : "w-10 shrink-0",
        className,
      )}
      {...props}
    >
      <span aria-live="polite" className="sr-only">
        {recording ? "Recording" : sent ? "Voice note sent" : ""}
      </span>

      <motion.button
        ref={micRef}
        type="button"
        aria-label="Record voice note"
        title="Record voice note"
        disabled={disabled}
        inert={barShown}
        onClick={start}
        initial={false}
        animate={{ opacity: barShown ? 0 : 1 }}
        transition={{ duration: 0 }}
        whileTap={reduce ? undefined : { scale: 0.95 }}
        className={cn(
          "filzo-surface-interactive grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-on-surface-variant outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
          sent && "text-emerald-400 hover:text-emerald-400",
        )}
      >
        <IconSwap id={sent ? "sent" : "mic"}>
          {sent ? <Check className="size-4" /> : <Mic className="size-4" />}
        </IconSwap>
      </motion.button>

      {barShown ? (
        <motion.div
          inert={!recording}
          initial={reduce ? { opacity: 0 } : false}
          animate={{ opacity: reduce && !recording ? 0 : 1 }}
          transition={{ duration: reduce ? 0.15 : 0 }}
          style={{ clipPath: frameClip, borderRadius: RADIUS }}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            stop(false);
          }}
          className="absolute inset-y-0 -inset-x-4 bg-border-strong p-px"
        >
          <motion.div
            style={{ clipPath: surfaceClip, borderRadius: RADIUS - 1 }}
            className="relative size-full bg-surface-container"
          >
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{
                opacity: recording ? 0 : 1,
                transition: recording ? CONTENT_OUT : ICON_IN,
              }}
              className={cn(
                "pointer-events-none absolute inset-0 grid place-items-center",
                sent ? "text-emerald-400" : "text-muted-foreground",
              )}
            >
              {sent ? <Check className="size-4" /> : <Mic className="size-4" />}
            </motion.span>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{
                opacity: recording ? 1 : 0,
                transition: recording ? CONTENT_IN : CONTENT_OUT,
              }}
              className="flex size-full items-center gap-2 px-[19px]"
            >
              <motion.button
                type="button"
                aria-label="Discard recording"
                title="Discard"
                onClick={() => stop(false)}
                whileTap={reduce ? undefined : { scale: 0.95 }}
                transition={SPRING_PRESS}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.06] hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Trash2 className="size-4" />
              </motion.button>

              <span
                aria-hidden="true"
                className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums text-foreground"
              >
                <motion.span
                  className="size-1.5 rounded-full bg-destructive"
                  animate={reduce ? undefined : { opacity: [1, 0.35, 1] }}
                  transition={{ duration: 1.2, ease: "easeInOut", repeat: Number.POSITIVE_INFINITY }}
                />
                {clock(elapsed)}
              </span>

              <span
                aria-hidden="true"
                className="flex h-6 min-w-0 flex-1 items-center justify-end overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_28px)]"
              >
                <motion.span style={{ x: scroll }} className="flex h-full shrink-0 items-center gap-[2px]">
                  {samples.map((sample) => (
                    <motion.span
                      key={sample.id}
                      initial={sample.id >= BARS && !reduce ? { scaleY: 0.12 } : false}
                      animate={{ scaleY: Math.max(0.12, sample.value) }}
                      transition={BAR_IN}
                      className="h-full w-[3px] shrink-0 origin-center rounded-full bg-primary/80"
                    />
                  ))}
                </motion.span>
              </span>

              <motion.button
                ref={sendRef}
                type="button"
                aria-label="Send voice note"
                title="Send voice note"
                onClick={() => stop(true)}
                whileTap={reduce ? undefined : { scale: 0.95 }}
                transition={SPRING_PRESS}
                className="filzo-btn-primary grid size-8 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowUp className="size-4" />
              </motion.button>
            </motion.div>
          </motion.div>
        </motion.div>
      ) : null}
    </div>
  );
}
