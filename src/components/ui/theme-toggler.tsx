"use client";

import { useRef, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export type Theme = "light" | "dark";

export interface ThemeTogglerProps {
  direction?: "vertical" | "horizontal";
  duration?: number;
  defaultTheme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  className?: string;
}

const STORAGE_KEY = "filzo.theme";
const EASING = "cubic-bezier(0.76, 0, 0.24, 1)";
const emptySubscribe = () => () => {};

function peekNextThemeBg(): string {
  const html = document.documentElement;
  html.classList.toggle("dark");
  const bg = getComputedStyle(document.body).backgroundColor;
  html.classList.toggle("dark");
  return bg || getComputedStyle(document.body).color || "currentColor";
}

export function ThemeToggler({
  direction = "vertical",
  duration = 550,
  defaultTheme = "dark",
  onThemeChange,
  className,
}: ThemeTogglerProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const animatingRef = useRef(false);
  const curtainRef = useRef<HTMLDivElement>(null);

  const isV = direction === "vertical";
  const scale0 = isV ? "scaleY(0)" : "scaleX(0)";
  const scale1 = isV ? "scaleY(1)" : "scaleX(1)";
  const originIn = isV ? "top center" : "left center";
  const originOut = isV ? "bottom center" : "right center";

  useEffect(() => {
    let resolved: Theme = document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Theme | null;
      if (saved === "light" || saved === "dark") {
        document.documentElement.classList.toggle("dark", saved === "dark");
        resolved = saved;
      }
    } catch {
      // Ignore storage access errors
    }
    const id = window.setTimeout(() => setTheme(resolved), 0);
    return () => window.clearTimeout(id);
  }, []);

  const toggle = () => {
    if (animatingRef.current) return;
    const curtain = curtainRef.current;
    if (!curtain) return;
    animatingRef.current = true;

    const next: Theme = theme === "dark" ? "light" : "dark";
    curtain.style.background = peekNextThemeBg();

    curtain.style.transition = "none";
    curtain.style.transformOrigin = originIn;
    curtain.style.transform = scale0;

    curtain.getBoundingClientRect();
    curtain.style.transition = `transform ${duration}ms ${EASING}`;
    curtain.style.transform = scale1;

    window.setTimeout(() => {
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      setTheme(next);
      onThemeChange?.(next);

      curtain.style.transformOrigin = originOut;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          curtain.style.transform = scale0;
        });
      });
    }, duration);

    window.setTimeout(() => {
      curtain.style.transition = "none";
      curtain.style.transform = scale0;
      curtain.style.transformOrigin = originIn;
      animatingRef.current = false;
    }, duration * 2 + 100);
  };

  const isDark = theme === "dark";

  return (
    <>
      {mounted &&
        createPortal(
          <div
            ref={curtainRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0"
            style={{ transform: scale0, transformOrigin: originIn, zIndex: 99999 }}
          />,
          document.body,
        )}

      <button
        type="button"
        onClick={toggle}
        className={cn(
          "filzo-surface-interactive inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Light mode" : "Dark mode"}
      >
        {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </button>
    </>
  );
}
