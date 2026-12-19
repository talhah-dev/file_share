"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { FileCategory } from "@/types/filzo";

interface PaletteConfig {
  bg: string;
  accent: string;
  label: string;
}

const CATEGORY_STYLE: Record<FileCategory, PaletteConfig> = {
  pdf: { bg: "#2B1920", accent: "#F26D7D", label: "PDF" },
  doc: { bg: "#192233", accent: "#6CA8FF", label: "DOC" },
  ppt: { bg: "#2E1E17", accent: "#FF925E", label: "PPT" },
  sheet: { bg: "#162A22", accent: "#4FD19B", label: "XLS" },
  archive: { bg: "#2A2417", accent: "#EAB85E", label: "ZIP" },
  video: { bg: "#251A30", accent: "#C68BFF", label: "VID" },
  audio: { bg: "#2C1B2A", accent: "#FF9FFC", label: "AUD" },
  code: { bg: "#1C1F2B", accent: "#93C5FD", label: "CODE" },
  image: { bg: "#1B252E", accent: "#67D4EF", label: "IMG" },
  binary: { bg: "#221E29", accent: "#C4BED0", label: "BIN" },
  other: { bg: "#221E29", accent: "#9B989F", label: "FILE" },
};

export interface FileTypeIconProps {
  category: FileCategory;
  extension?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "size-10 rounded-[10px]", svg: "size-7", font: 9 },
  md: { box: "size-12 rounded-[11px]", svg: "size-9", font: 10 },
  lg: { box: "size-full min-h-[120px] rounded-[12px]", svg: "size-16", font: 10.5 },
};

/**
 * Custom flat SVG logo tiles for every common file format.
 * Rendered whenever a file does not have an image preview.
 */
export function FileTypeIcon({
  category,
  extension,
  size = "md",
  className,
}: FileTypeIconProps) {
  const palette = CATEGORY_STYLE[category];
  const s = SIZE_MAP[size];
  const tag = (extension || palette.label).replace(/^\./, "").toUpperCase().slice(0, 4);

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-inset ring-white/[0.08]",
        s.box,
        className,
      )}
      style={{ backgroundColor: palette.bg }}
      aria-label={`${tag} file`}
    >
      <svg
        viewBox="0 0 48 48"
        className={s.svg}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Document body */}
        <path
          d="M11 7C11 5.34315 12.3431 4 14 4H28.1716C28.9672 4 29.7303 4.31607 30.2929 4.87868L36.1213 10.7071C36.6839 11.2697 37 12.0328 37 12.8284V41C37 42.6569 35.6569 44 34 44H14C12.3431 44 11 42.6569 11 41V7Z"
          fill="#18141F"
          stroke={palette.accent}
          strokeOpacity="0.45"
          strokeWidth="1.75"
        />
        {/* Folded corner */}
        <path
          d="M28 4V10C28 11.1046 28.8954 12 30 12H37"
          stroke={palette.accent}
          strokeOpacity="0.55"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        {/* Category glyph lines */}
        {category === "sheet" ? (
          <g stroke={palette.accent} strokeOpacity="0.7" strokeWidth="1.5">
            <rect x="16" y="16" width="16" height="9" rx="1.5" />
            <line x1="24" y1="16" x2="24" y2="25" />
            <line x1="16" y1="20.5" x2="32" y2="20.5" />
          </g>
        ) : category === "ppt" ? (
          <g stroke={palette.accent} strokeOpacity="0.75" strokeWidth="1.5">
            <rect x="16" y="16" width="16" height="9" rx="1.5" />
            <line x1="19" y1="21.5" x2="29" y2="21.5" />
          </g>
        ) : category === "video" ? (
          <path
            d="M21 16.5L29 21L21 25.5V16.5Z"
            fill={palette.accent}
            fillOpacity="0.85"
          />
        ) : category === "audio" ? (
          <g stroke={palette.accent} strokeWidth="2" strokeLinecap="round">
            <line x1="18" y1="21" x2="18" y2="21" />
            <line x1="21" y1="17.5" x2="21" y2="24.5" />
            <line x1="24" y1="15.5" x2="24" y2="26.5" />
            <line x1="27" y1="18.5" x2="27" y2="23.5" />
            <line x1="30" y1="20.5" x2="30" y2="21.5" />
          </g>
        ) : category === "archive" ? (
          <g fill={palette.accent} fillOpacity="0.75">
            <rect x="22.5" y="14" width="3" height="2" rx="0.5" />
            <rect x="22.5" y="18" width="3" height="2" rx="0.5" />
            <rect x="22.5" y="22" width="3" height="2" rx="0.5" />
          </g>
        ) : category === "code" ? (
          <path
            d="M20.5 17.5L17 21L20.5 24.5M27.5 17.5L31 21L27.5 24.5"
            stroke={palette.accent}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <g stroke={palette.accent} strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round">
            <line x1="17" y1="18" x2="29" y2="18" />
            <line x1="17" y1="22.5" x2="25" y2="22.5" />
          </g>
        )}

        {/* Solid extension pill */}
        <rect x="13" y="29" width="22" height="10" rx="3" fill={palette.accent} />
        <text
          x="24"
          y="36.2"
          textAnchor="middle"
          fontSize={tag.length >= 4 ? "6.2" : "7.2"}
          fontWeight="700"
          fill="#120F17"
          style={{ fontFamily: "var(--font-geist-mono), ui-monospace, monospace" }}
        >
          {tag}
        </text>
      </svg>
    </div>
  );
}
