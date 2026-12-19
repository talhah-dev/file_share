"use client";

import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

/**
 * Observes the `dark` class on `<html>` so canvas components
 * (InteractiveParticles, AnimatedFooter ASCII hands) stay synced
 * with ThemeToggler.
 */
export function useThemeMode(): ThemeMode {
  const [theme, setTheme] = useState<ThemeMode>("dark");

  useEffect(() => {
    const html = document.documentElement;
    const sync = () => setTheme(html.classList.contains("dark") ? "dark" : "light");
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}
