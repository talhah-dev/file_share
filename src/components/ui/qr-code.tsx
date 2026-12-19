"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { encode } from "uqr";
import { cn } from "@/lib/utils";

export type QrCodeVariant = "swarm" | "ripple" | "scan" | "smoke";

export interface QrCodeOrigin {
  x: number;
  y: number;
}

export interface AnimatedQrCodeProps {
  value: string;
  shown: boolean;
  variant?: QrCodeVariant;
  size?: number;
  origin?: QrCodeOrigin;
  ink?: string;
  paper?: string;
  onSettled?: (shown: boolean) => void;
  ariaLabel?: string;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
  className?: string;
}

const QUIET = 2;
const SPREAD = 600;
const PIECE_IN = 500;
const TOTAL = SPREAD + PIECE_IN;
const EXIT_RATE = 1.6;
const TURN_MS = 90;
const REDUCED_MS = 200;
const JITTER = 70;
const BEND = 0.14;
const BEND_SPREAD = 0.12;
const STRETCH = 1.3;
const EYE_STRETCH = 0.2;
const DROP = 1.6;
const SCAN_TRAIL = 28;
const PUFFS = 90;
const PUFF_LIFE = 560;
const SMOKE_EMIT = SPREAD * 0.9;
const SMOKE_BAND = 0.75;
const PUFF_START = 1.4;
const PUFF_END = 3.6;
const PUFF_ALPHA = 0.22;
const SMOKE_DRIFT = 1;
const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;

const puffSprites = new Map<string, HTMLCanvasElement>();
function puffSprite(ink: string) {
  const cached = puffSprites.get(ink);
  if (cached) return cached;
  const s = 96;
  const sprite = document.createElement("canvas");
  sprite.width = s;
  sprite.height = s;
  const g = sprite.getContext("2d");
  if (g) {
    const fall = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    fall.addColorStop(0, "rgba(0,0,0,1)");
    fall.addColorStop(0.45, "rgba(0,0,0,0.55)");
    fall.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fall;
    g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = ink;
    g.fillRect(0, 0, s, s);
  }
  puffSprites.set(ink, sprite);
  return sprite;
}

const SMOKE_RES = 0.5;
const smokeLayers = new Map<number, CanvasRenderingContext2D | null>();
function smokeLayer(size: number) {
  if (!smokeLayers.has(size)) {
    const layer = document.createElement("canvas");
    layer.width = Math.ceil(size * SMOKE_RES);
    layer.height = layer.width;
    const lctx = layer.getContext("2d");
    lctx?.scale(SMOKE_RES, SMOKE_RES);
    smokeLayers.set(size, lctx);
  }
  return smokeLayers.get(size) ?? null;
}

const OMEGA = 7;
const SETTLE_END = 1 - (1 + OMEGA) * Math.exp(-OMEGA);
const settle = (t: number) => (1 - (1 + OMEGA * t) * Math.exp(-OMEGA * t)) / SETTLE_END;
const speedAt = (t: number) => OMEGA * t * Math.exp(1 - OMEGA * t);
const DEFAULT_ORIGIN: Record<"swarm" | "ripple", QrCodeOrigin> = {
  swarm: { x: 0.5, y: 1 },
  ripple: { x: 0.5, y: 0.5 },
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hash(n: number) {
  let t = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  t ^= t >>> 13;
  t = Math.imul(t, 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

interface Piece {
  eye: boolean;
  x: number;
  y: number;
  side: number;
  d: number;
  r: number;
}

interface Layout {
  cell: number;
  dot: number;
  radius: number;
  pieces: Piece[];
  reach: number;
  ox: number;
  oy: number;
  size: number;
}

function isEye(x: number, y: number, n: number) {
  return (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
}

function buildLayout(value: string, size: number, origin: QrCodeOrigin): Layout {
  const { data, size: n } = encode(value || " ", { ecc: "M", border: 0 });
  const cell = Math.max(2, Math.floor(size / (n + QUIET * 2)));
  const gap = Math.max(1, Math.round(cell * 0.12));
  const dot = cell - gap;
  const start = Math.round((size - n * cell) / 2);
  const ox = origin.x * size;
  const oy = origin.y * size;

  const pieces: Piece[] = [];
  const add = (eye: boolean, x: number, y: number, side: number, seed: number) => {
    pieces.push({
      eye,
      x,
      y,
      side,
      d: Math.hypot(x + side / 2 - ox, y + side / 2 - oy),
      r: hash(seed),
    });
  };
  const eyeSide = cell * 7 - gap;
  const far = start + (n - 7) * cell;
  add(true, start, start, eyeSide, -1);
  add(true, far, start, eyeSide, -2);
  add(true, start, far, eyeSide, -3);
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark && !isEye(x, y, n)) add(false, start + x * cell, start + y * cell, dot, y * n + x);
    });
  });
  const reach = Math.max(1, ...pieces.map((p) => p.d));
  for (const p of pieces) p.d /= reach;

  return { cell, dot, radius: dot * 0.32, pieces, reach, ox, oy, size };
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: number,
  cell: number,
  radius: number,
) {
  const r = cell * 2;
  ctx.beginPath();
  ctx.roundRect(x, y, side, side, r);
  ctx.roundRect(x + cell, y + cell, side - cell * 2, side - cell * 2, r - cell);
  ctx.fill("evenodd");
  ctx.beginPath();
  ctx.roundRect(
    x + cell * 2,
    y + cell * 2,
    side - cell * 4,
    side - cell * 4,
    Math.max(radius, r - cell * 2),
  );
  ctx.fill();
}

function pieceStart(p: Piece, variant: QrCodeVariant, size: number) {
  if (variant === "scan") return clamp01((p.y + p.side / 2) / size) * SPREAD;
  if (variant === "smoke")
    return (1 - clamp01((p.y + p.side / 2) / size)) * (SPREAD - JITTER) + p.r * JITTER;
  if (variant === "ripple") return p.d * SPREAD;
  return p.d * (SPREAD - JITTER) + p.r * JITTER;
}

function drawSmoke(ctx: CanvasRenderingContext2D, layout: Layout, clock: number, ink: string) {
  const { size, cell, pieces } = layout;
  const lctx = smokeLayer(size);
  if (!lctx) return;
  const sprite = puffSprite(ink);
  lctx.clearRect(0, 0, size, size);

  for (const p of pieces) {
    const t = (clock - pieceStart(p, "smoke", size)) / PIECE_IN;
    if (t <= 0 || t >= 1) continue;
    const k = settle(t);
    const half = p.side / 2;
    const haze = (p.eye ? half * 1.3 : cell * 1.6) * (1.4 - k);
    lctx.globalAlpha = 0.35 * Math.min(1, t * 4) * (1 - k);
    lctx.drawImage(
      sprite,
      p.x + half - haze,
      p.y + half - haze + (1 - k) * cell * SMOKE_DRIFT,
      haze * 2,
      haze * 2,
    );
  }

  for (let i = 0; i < PUFFS; i++) {
    const age = clock - (i / PUFFS) * SMOKE_EMIT;
    const u = age / PUFF_LIFE;
    if (u <= 0 || u >= 1) continue;
    const h1 = hash(i * 3 + 1);
    const h2 = hash(i * 3 + 2);
    const h3 = hash(i * 3 + 3);
    const rise = size * (0.55 + 0.6 * h2) * (1 - (1 - u) ** 2);
    const curl = Math.sin(h3 * TAU + u * 4) * cell * 2.4 * u;
    const x = size / 2 + (h1 - 0.5) * size * SMOKE_BAND + curl;
    const y = size + cell * 2 - rise;
    const r = cell * (PUFF_START + (PUFF_END - PUFF_START) * u);
    lctx.globalAlpha = PUFF_ALPHA * Math.min(1, u * 6) * (1 - u) ** 1.5;
    lctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(lctx.canvas, 0, 0, size, size);
}

function draw(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  clock: number,
  variant: QrCodeVariant,
  reduce: boolean,
  ink: string,
  paper: string,
) {
  const { cell, dot, radius, pieces, reach, ox, oy, size } = layout;
  ctx.globalAlpha = 1;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = ink;

  if (reduce) {
    ctx.globalAlpha = clock / TOTAL;
    ctx.beginPath();
    for (const p of pieces) if (!p.eye) ctx.roundRect(p.x, p.y, dot, dot, radius);
    ctx.fill();
    for (const p of pieces) if (p.eye) drawEye(ctx, p.x, p.y, p.side, cell, radius);
    ctx.globalAlpha = 1;
    return;
  }

  ctx.beginPath();
  for (const p of pieces) {
    if (!p.eye && clock - pieceStart(p, variant, size) >= PIECE_IN) {
      ctx.roundRect(p.x, p.y, dot, dot, radius);
    }
  }
  ctx.fill();
  for (const p of pieces) {
    if (p.eye && clock - pieceStart(p, variant, size) >= PIECE_IN) {
      drawEye(ctx, p.x, p.y, p.side, cell, radius);
    }
  }

  const q = clock / SPREAD;
  if (q > 0 && q < 1 && (variant === "ripple" || variant === "scan")) {
    ctx.save();
    const fade = Math.sin(Math.PI * q);
    if (variant === "ripple") {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.22 * fade;
      ctx.beginPath();
      ctx.arc(ox, oy, q * reach, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const y = q * size;
      const trail = ctx.createLinearGradient(0, y - SCAN_TRAIL, 0, y);
      trail.addColorStop(0, "transparent");
      trail.addColorStop(1, ink);
      ctx.globalAlpha = 0.08 * fade;
      ctx.fillStyle = trail;
      ctx.fillRect(0, y - SCAN_TRAIL, size, SCAN_TRAIL);
      ctx.globalAlpha = 0.3 * fade;
      ctx.fillStyle = ink;
      ctx.fillRect(0, y - 1, size, 1.5);
    }
    ctx.restore();
  }

  for (const p of pieces) {
    const t = (clock - pieceStart(p, variant, size)) / PIECE_IN;
    if (t <= 0 || t >= 1) continue;
    const k = settle(t);
    const half = p.side / 2;
    const cx = p.x + half;
    const cy = p.y + half;
    ctx.save();

    if (variant === "ripple") {
      ctx.globalAlpha = Math.min(1, t * 4);
      ctx.translate(cx, cy);
      if (p.eye) {
        ctx.scale(k, k);
        drawEye(ctx, -half, -half, p.side, cell, radius);
      } else {
        const s = dot * k;
        ctx.beginPath();
        ctx.roundRect(-s / 2, -s / 2, s, s, s / 2 + (radius - s / 2) * k);
        ctx.fill();
      }
    } else if (variant === "smoke") {
      ctx.globalAlpha = k ** 1.4;
      ctx.translate(0, (1 - k) * cell * SMOKE_DRIFT);
      if (p.eye) drawEye(ctx, p.x, p.y, p.side, cell, radius);
      else {
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, dot, dot, radius);
        ctx.fill();
      }
    } else if (variant === "scan") {
      ctx.globalAlpha = Math.min(1, t * 3);
      ctx.translate(0, -(1 - k) * cell * DROP);
      if (p.eye) drawEye(ctx, p.x, p.y, p.side, cell, radius);
      else {
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, dot, dot, radius);
        ctx.fill();
      }
    } else {
      const dx = cx - ox;
      const dy = cy - oy;
      const side = dx < 0 ? 1 : -1;
      const bend = (BEND + BEND_SPREAD * p.r) * side;
      const qx = ox + dx / 2 + dy * bend;
      const qy = oy + dy / 2 - dx * bend;
      const u = 1 - k;
      const x = u * u * ox + 2 * u * k * qx + k * k * cx;
      const y = u * u * oy + 2 * u * k * qy + k * k * cy;
      const angle = Math.atan2(
        u * (qy - oy) + k * (cy - qy),
        u * (qx - ox) + k * (cx - qx),
      );
      const rest = Math.round(angle / QUARTER) * QUARTER;
      const v = speedAt(t) * p.d;
      const along = 1 + STRETCH * v * (p.eye ? EYE_STRETCH : 1);
      const across = 1 / along;
      ctx.globalAlpha = Math.min(1, t * 6);
      ctx.translate(x, y);
      ctx.rotate(rest + (angle - rest) * (1 - k) ** 2);
      if (p.eye) {
        ctx.scale(along, across);
        drawEye(ctx, -half, -half, p.side, cell, radius);
      } else {
        const l = dot * along;
        const w = dot * across;
        ctx.beginPath();
        ctx.roundRect(
          -l / 2,
          -w / 2,
          l,
          w,
          Math.min(w / 2, radius + (w / 2 - radius) * Math.min(1, v * 2)),
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (variant === "smoke") drawSmoke(ctx, layout, clock, ink);
  ctx.globalAlpha = 1;
}

/**
 * Animated QR Code (BeUI)
 * Canvas-rendered rounded-dot QR code with reversible swarm, ripple, scan,
 * and smoke arrival animations. Powered by `uqr`.
 */
export function AnimatedQrCode({
  value,
  shown,
  variant = "swarm",
  size = 264,
  origin,
  ink = "#120f17",
  paper = "#ffffff",
  onSettled,
  ariaLabel,
  canvasRef: externalRef,
  className,
}: AnimatedQrCodeProps) {
  const reduce = useReducedMotion() ?? false;
  const internalRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = externalRef ?? internalRef;
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const clockRef = useRef(0);
  const rateRef = useRef(0);
  const fallback = DEFAULT_ORIGIN[variant === "ripple" ? "ripple" : "swarm"];
  const ox = origin?.x ?? fallback.x;
  const oy = origin?.y ?? fallback.y;
  const layout = useMemo(() => buildLayout(value, size, { x: ox, y: oy }), [value, size, ox, oy]);

  const live = useRef({ layout, variant, reduce, ink, paper, onSettled });
  useLayoutEffect(() => {
    live.current = { layout, variant, reduce, ink, paper, onSettled };
  });

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctxRef.current = ctx;
  }, [size, canvasRef]);

  useLayoutEffect(() => {
    const ctx = ctxRef.current;
    if (ctx) draw(ctx, layout, clockRef.current, variant, reduce, ink, paper);
  }, [layout, variant, reduce, ink, paper]);

  useEffect(() => {
    const target = shown ? TOTAL : 0;
    if (clockRef.current === target) return;
    if (clockRef.current === 0 || clockRef.current === TOTAL) {
      rateRef.current = shown ? 1 : -EXIT_RATE;
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(250, now - last);
      last = now;
      const cur = live.current;
      const goal = shown ? 1 : -EXIT_RATE;
      rateRef.current += (goal - rateRef.current) * (1 - Math.exp(-dt / TURN_MS));
      const scale = cur.reduce ? TOTAL / REDUCED_MS : 1;
      const next = Math.min(TOTAL, Math.max(0, clockRef.current + dt * rateRef.current * scale));
      clockRef.current = next;
      const ctx = ctxRef.current;
      if (ctx) draw(ctx, cur.layout, next, cur.variant, cur.reduce, cur.ink, cur.paper);
      if (next === target) {
        cur.onSettled?.(shown);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [shown, variant]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={shown ? ariaLabel ?? `QR code for ${value}` : undefined}
      aria-hidden={shown ? undefined : true}
      width={size}
      height={size}
      className={cn("aspect-square h-auto max-w-full rounded-[16px] ring-1 ring-border-strong", className)}
      style={{ width: size, backgroundColor: paper }}
    />
  );
}
