"use client";

import { useState, useRef, useEffect, useMemo, useId } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

function detectUnsupportedBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  const isSafari =
    ua.includes("safari") &&
    !ua.includes("chrome") &&
    !ua.includes("chromium") &&
    !ua.includes("android") &&
    !ua.includes("firefox");
  return isSafari || ua.includes("crios");
}

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const buttonMotionVariants = {
  step1: { x: 0, width: 108 },
  step2: { x: 0, width: 210 },
};

const iconMotionVariants = {
  hidden: { x: -24, opacity: 0, scale: 0.7 },
  visible: { x: 0, opacity: 1, scale: 1 },
};

const getResultVariants = (index: number, unsupported: boolean) => ({
  initial: { y: 0, scale: 0.85, opacity: 0, filter: unsupported ? "none" : "blur(6px)" },
  animate: { y: (index + 1) * 44, scale: 1, opacity: 1, filter: "blur(0px)" },
  exit: { y: 0, scale: 0.85, opacity: 0 },
});

const getResultTransition = (index: number) => ({
  duration: 0.35,
  delay: index * 0.05,
  type: "spring" as const,
  stiffness: 420,
  damping: 30,
});

function SearchSvgIcon({ isUnsupported }: { isUnsupported: boolean }) {
  return (
    <motion.svg
      initial={{ opacity: 0, scale: 0.8, filter: isUnsupported ? "none" : "blur(4px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.8, filter: isUnsupported ? "none" : "blur(4px)" }}
      transition={{ duration: 0.2 }}
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M10 6.5C10 8.433 8.433 10 6.5 10C4.567 10 3 8.433 3 6.5C3 4.567 4.567 3 6.5 3C8.433 3 10 4.567 10 6.5ZM9.30884 10.0159C8.53901 10.6318 7.56251 11 6.5 11C4.01472 11 2 8.98528 2 6.5C2 4.01472 4.01472 2 6.5 2C8.98528 2 11 4.01472 11 6.5C11 7.56251 10.6318 8.53901 10.0159 9.30884L12.8536 12.1464C13.0488 12.3417 13.0488 12.6583 12.8536 12.8536C12.6583 13.0488 12.3417 13.0488 12.1464 12.8536L9.30884 10.0159Z"
        fillRule="evenodd"
        clipRule="evenodd"
        fill="currentColor"
      />
    </motion.svg>
  );
}

function LoadingSvgIcon() {
  const lines: [number, number, number, number][] = [
    [128, 32, 128, 64],
    [195.88, 60.12, 173.25, 82.75],
    [224, 128, 192, 128],
    [195.88, 195.88, 173.25, 173.25],
    [128, 224, 128, 192],
    [60.12, 195.88, 82.75, 173.25],
    [32, 128, 64, 128],
    [60.12, 60.12, 82.75, 82.75],
  ];
  return (
    <svg
      className="gooey-search-loading"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      aria-label="Searching"
      role="status"
      style={{ width: 16, height: 16 }}
    >
      <rect width="256" height="256" fill="none" />
      {lines.map(([x1, y1, x2, y2], i) => (
        <line
          key={i}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={18}
        />
      ))}
    </svg>
  );
}

export interface GooeySearchOption {
  id: string;
  label: string;
}

export interface GooeySearchProps {
  items?: string[];
  options?: GooeySearchOption[];
  value?: string;
  onQueryChange?: (query: string) => void;
  onSearch?: (query: string) => Promise<string[]> | string[];
  placeholder?: string;
  buttonLabel?: string;
  onSelect?: (item: string) => void;
  onSelectOption?: (option: GooeySearchOption) => void;
  className?: string;
  debounceMs?: number;
  maxResults?: number;
  showDropdown?: boolean;
}

/**
 * Gooey Search (VengeanceUI)
 * Migrated to `motion/react` with live query sync, keyboard Escape collapse,
 * outside-click handling, and clean high-contrast pill styling matching DESIGN.md.
 */
const EMPTY_ITEMS: string[] = [];

export function GooeySearch({
  items = EMPTY_ITEMS,
  options,
  value,
  onQueryChange,
  onSearch,
  placeholder = "Search…",
  buttonLabel = "Search",
  onSelect,
  onSelectOption,
  className,
  debounceMs = 220,
  maxResults = 4,
  showDropdown = true,
}: GooeySearchProps) {
  const uid = useId().replace(/:/g, "_");
  const filterId = `gooey-search-${uid}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [internalQuery, setInternalQuery] = useState("");
  const searchText = value ?? internalQuery;

  const [results, setResults] = useState<GooeySearchOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const isUnsupported = useMemo(() => detectUnsupportedBrowser(), []);
  const debouncedQuery = useDebounce(searchText, debounceMs);

  const updateQuery = (next: string) => {
    if (value === undefined) setInternalQuery(next);
    onQueryChange?.(next);
  };

  useEffect(() => {
    if (step === 2) inputRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (step !== 2) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setIsFocused(false);
        if (!searchText.trim()) setStep(1);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [step, searchText]);

  useEffect(() => {
    if (!showDropdown) return;
    let cancelled = false;

    const run = async () => {
      const q = debouncedQuery.trim().toLowerCase();
      if (!q) {
        setResults((prev) => (prev.length === 0 ? prev : []));
        setIsLoading((prev) => (prev ? false : prev));
        return;
      }

      setIsLoading(true);
      try {
        let matched: GooeySearchOption[];
        if (onSearch) {
          const data = await onSearch(debouncedQuery);
          matched = data.map((label, i) => ({ id: `${label}-${i}`, label }));
        } else if (options) {
          matched = options.filter((opt) => opt.label.toLowerCase().includes(q));
        } else {
          matched = items
            .filter((item) => item.toLowerCase().includes(q))
            .map((label, i) => ({ id: `${label}-${i}`, label }));
        }
        if (!cancelled) setResults(matched.slice(0, maxResults));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, items, options, onSearch, maxResults, showDropdown]);

  const collapseOrClear = () => {
    updateQuery("");
    setResults([]);
    setIsFocused(false);
    setStep(1);
  };

  const dropdownVisible = showDropdown && step === 2 && isFocused && results.length > 0 && searchText.trim().length > 0;

  return (
    <div ref={rootRef} className={cn("relative z-30 inline-flex items-center", className)}>
      <style>{`
        .gooey-search-loading {
          animation: gooeySearchSpin 0.55s linear infinite;
          transform-origin: center center;
        }
        @keyframes gooeySearchSpin { to { transform: rotate(360deg); } }
      `}</style>

      <svg aria-hidden="true" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -14"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        className="relative flex items-center gap-2"
        style={{ filter: isUnsupported ? "none" : `url(#${filterId})` }}
      >
        <motion.div
          variants={buttonMotionVariants}
          initial="step1"
          animate={step === 1 ? "step1" : "step2"}
          transition={{ duration: 0.42, type: "spring", stiffness: 420, damping: 32 }}
          onClick={() => step === 1 && setStep(2)}
          role={step === 1 ? "button" : undefined}
          tabIndex={step === 1 ? 0 : undefined}
          aria-label={step === 1 ? "Open search" : undefined}
          onKeyDown={(e) => {
            if (step === 1 && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              setStep(2);
            }
          }}
          className="relative flex h-9 cursor-pointer items-center rounded-full bg-inverse-surface px-3.5 text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {step === 1 ? (
            <span className="flex w-full items-center justify-center gap-1.5 text-[13px] font-medium tracking-[-0.01em] text-background/85 select-none">
              <SearchSvgIcon isUnsupported={isUnsupported} />
              <span>{buttonLabel}</span>
            </span>
          ) : (
            <div className="flex w-full items-center gap-1.5">
              <input
                ref={inputRef}
                type="search"
                value={searchText}
                placeholder={placeholder}
                aria-label="Search shared items"
                onFocus={() => setIsFocused(true)}
                onChange={(e) => {
                  updateQuery(e.target.value);
                  setIsFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    collapseOrClear();
                  }
                }}
                className="w-full min-w-0 bg-transparent text-[13px] font-medium text-background placeholder:text-background/50 outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="button"
                aria-label="Clear search"
                onClick={(e) => {
                  e.stopPropagation();
                  collapseOrClear();
                }}
                className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-background/60 transition-colors hover:bg-background/15 hover:text-background"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
        </motion.div>

        <AnimatePresence>
          {step === 2 && (
            <motion.button
              key="icon-bubble"
              type="button"
              aria-label="Search"
              onClick={() => inputRef.current?.focus()}
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={iconMotionVariants}
              transition={{ duration: 0.35, type: "spring", stiffness: 420, damping: 28 }}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-inverse-surface text-background transition-opacity hover:opacity-90"
            >
              {isLoading ? <LoadingSvgIcon /> : <SearchSvgIcon isUnsupported={isUnsupported} />}
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Floating suggestion pills rendered cleanly outside the goo filter so text stays razor sharp */}
      <AnimatePresence>
        {dropdownVisible && (
          <motion.ul
            role="listbox"
            aria-label="Search results"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-0 top-1 z-40 w-[254px]"
          >
            <AnimatePresence mode="popLayout">
              {results.map((option, index) => (
                <motion.li
                  key={option.id}
                  role="option"
                  aria-selected="false"
                  tabIndex={0}
                  variants={getResultVariants(index, isUnsupported)}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={getResultTransition(index)}
                  onClick={() => {
                    onSelectOption?.(option);
                    onSelect?.(option.label);
                    setIsFocused(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectOption?.(option);
                      onSelect?.(option.label);
                      setIsFocused(false);
                    }
                  }}
                  className="pointer-events-auto absolute left-0 right-0 flex h-9 cursor-pointer items-center gap-2 rounded-full bg-popover px-3.5 text-[13px] text-on-surface-variant ring-1 ring-inset ring-border-strong transition-colors hover:bg-surface-container-hover"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="truncate">{option.label}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export default GooeySearch;
