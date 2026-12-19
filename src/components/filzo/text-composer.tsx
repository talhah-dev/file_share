"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { Send, Globe, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TextComposerProps {
  onlySameIp: boolean;
  expanded?: boolean;
  onSend: (text: string) => boolean;
}

export function TextComposer({
  onlySameIp,
  expanded = false,
  onSend,
}: TextComposerProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim().length > 0;

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, expanded]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSend) return;
    if (onSend(value)) setValue("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="filzo-panel w-full rounded-[16px] p-3 sm:p-3.5"
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            handleSubmit();
          }
        }}
        rows={expanded ? 8 : 3}
        placeholder="Paste link, note, or code…"
        aria-label="Text to share"
        className={cn(
          "w-full resize-none overflow-hidden bg-transparent px-1.5 py-1 text-[15px] leading-[1.6] text-foreground placeholder:text-on-surface-subtle outline-none transition-[min-height] duration-200 ease-out",
          expanded ? "min-h-[220px]" : "min-h-[84px]",
        )}
      />

      <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-border pt-2.5">
        <div className="flex items-center gap-2 text-[12px] text-on-surface-subtle">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ring-1 ring-inset",
              onlySameIp
                ? "bg-primary/15 text-[#dec4ff] ring-primary/30"
                : "bg-white/[0.04] text-muted-foreground ring-white/[0.07]",
            )}
          >
            {onlySameIp ? (
              <>
                <Shield className="size-3" /> Same IP
              </>
            ) : (
              <>
                <Globe className="size-3" /> Global
              </>
            )}
          </span>
        </div>

        <button
          type="submit"
          disabled={!canSend}
          className="filzo-btn-primary inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"
        >
          <span>Send</span>
          <Send className="size-3.5" />
        </button>
      </div>
    </form>
  );
}
