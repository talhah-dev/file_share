"use client";

import React, { useCallback, useEffect, useState } from "react";
import { InteractiveParticles } from "@/components/ui/interactive-particles";
import { createParticleTextDataUrl } from "@/lib/filzo-utils";
import { useThemeMode } from "@/lib/hooks/use-theme-mode";

/**
 * Centered top Filzo heading rendered via InteractiveParticles.
 * Falls back cleanly to crisp typography if reduced motion is enabled or WebGL fails.
 */
export function FilzoHero() {
  const theme = useThemeMode();
  const [textSrc, setTextSrc] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const handleReady = useCallback(() => setReady(true), []);
  const handleError = useCallback(() => setWebglFailed(true), []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    if (reducedMotion || webglFailed) return;
    let active = true;
    const build = async () => {
      try {
        await document.fonts?.ready;
      } catch {
        // Proceed with fallback font if FontFaceSet isn't ready.
      }
      if (!active) return;
      const dataUrl = createParticleTextDataUrl("Filzo");
      if (dataUrl) setTextSrc(dataUrl);
    };
    build();
    return () => {
      active = false;
    };
  }, [reducedMotion, webglFailed]);

  const useParticles = Boolean(textSrc && !reducedMotion && !webglFailed);

  return (
    <header className="relative flex w-full flex-col items-center pt-6 pb-2 sm:pt-8 sm:pb-3">
      <div className="relative flex h-[116px] w-full max-w-[560px] items-center justify-center sm:h-[148px] sm:max-w-[680px]">
        {/* Accessible & instant first-paint heading; fades smoothly once particles mount */}
        <h1
          className={`pointer-events-none select-none text-center text-[54px] font-bold leading-[1.04] tracking-[-0.045em] text-foreground transition-opacity duration-300 sm:text-[72px] ${
            useParticles && ready ? "opacity-0" : "opacity-100"
          }`}
        >
          Filzo<span className="text-primary">.</span>
        </h1>

        {useParticles && textSrc && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 transition-opacity duration-300 ${
              ready ? "opacity-100" : "opacity-0"
            }`}
          >
            <InteractiveParticles
              src={textSrc}
              allowUpload={false}
              background="transparent"
              color={theme === "dark" ? "#FFFFFF" : "#141118"}
              size={1.45}
              randomness={0.8}
              depth={2.2}
              touchRadius={0.18}
              maxDimension={320}
              threshold={24}
              onReady={handleReady}
              onError={handleError}
            />
          </div>
        )}
      </div>
    </header>
  );
}
