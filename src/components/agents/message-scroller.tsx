"use client";

import { ArrowDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type ComponentPropsWithRef,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

const JUMP_IN = { duration: 0.2, ease: EASE_OUT } as const;
const JUMP_OUT = { duration: 0.14, ease: EASE_OUT } as const;

export interface MessageScrollerProps extends ComponentPropsWithRef<"div"> {
  followOutput?: boolean;
  followThreshold?: number;
  smooth?: boolean;
  onFollowChange?: (following: boolean) => void;
  label?: string;
  busy?: boolean;
  jumpButton?: boolean;
  viewportClassName?: string;
  contentClassName?: string;
  viewportRef?: Ref<HTMLElement>;
  viewportProps?: Omit<
    ComponentPropsWithRef<"section">,
    "children" | "className" | "ref"
  >;
  contentProps?: Omit<
    ComponentPropsWithRef<"div">,
    "children" | "className" | "ref"
  >;
}

/**
 * Message Scroller (beUI)
 * Reader-aware conversation viewport that pins to the live edge while reading
 * the bottom, releases instantly when scrolling up, and shows a jump-to-latest button.
 */
export function MessageScroller({
  followOutput = true,
  followThreshold = 64,
  smooth = true,
  onFollowChange,
  label = "Global chat messages",
  busy,
  jumpButton = true,
  viewportClassName,
  contentClassName,
  viewportRef: externalViewportRef,
  viewportProps,
  contentProps,
  className,
  children,
  ...props
}: MessageScrollerProps) {
  const reduce = useReducedMotion() ?? false;
  const viewportRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(followOutput);
  const programmaticScrollRef = useRef(false);
  const scrollTimerRef = useRef<number | undefined>(undefined);
  const frameRef = useRef<number | undefined>(undefined);
  const [atLiveEdge, setAtLiveEdge] = useState(true);

  const {
    onScroll: onViewportScroll,
    onWheel: onViewportWheel,
    onTouchStart: onViewportTouchStart,
    onKeyDown: onViewportKeyDown,
    ...restViewportProps
  } = viewportProps ?? {};

  useImperativeHandle(externalViewportRef, () => viewportRef.current as HTMLElement, []);

  const setFollowing = useCallback(
    (next: boolean) => {
      if (followingRef.current === next) return;
      followingRef.current = next;
      setAtLiveEdge(next);
      onFollowChange?.(next);
    },
    [onFollowChange],
  );

  const releaseAfterScroll = useCallback(
    (viewport: HTMLElement, behavior: ScrollBehavior) => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      const release = () => {
        programmaticScrollRef.current = false;
        viewport.removeEventListener("scrollend", release);
        if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      };
      if (behavior !== "smooth") {
        scrollTimerRef.current = window.setTimeout(release, 0);
        return;
      }
      const hasScrollEnd = "onscrollend" in window;
      if (hasScrollEnd) viewport.addEventListener("scrollend", release);
      scrollTimerRef.current = window.setTimeout(release, hasScrollEnd ? 1200 : 320);
    },
    [],
  );

  const scrollToEnd = useCallback(
    (behavior: ScrollBehavior) => {
      const viewport = viewportRef.current;
      if (!viewport) return;

      programmaticScrollRef.current = true;
      if (typeof viewport.scrollTo === "function") {
        viewport.scrollTo({ top: viewport.scrollHeight, behavior });
      } else {
        viewport.scrollTop = viewport.scrollHeight;
      }
      releaseAfterScroll(viewport, behavior);
    },
    [releaseAfterScroll],
  );

  const handleScroll = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport || programmaticScrollRef.current) return;

    const distance =
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    setFollowing(distance <= followThreshold);
  }, [followThreshold, setFollowing]);

  const leaveLiveEdge = useCallback(() => {
    programmaticScrollRef.current = false;
  }, []);

  useLayoutEffect(() => {
    followingRef.current = followOutput;
    if (!followOutput) return;

    frameRef.current = requestAnimationFrame(() => scrollToEnd("auto"));
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [followOutput, scrollToEnd]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (!followOutput || !followingRef.current) return;
      scrollToEnd(reduce || !smooth ? "auto" : "smooth");
    });
    observer.observe(content);

    return () => observer.disconnect();
  }, [followOutput, reduce, scrollToEnd, smooth]);

  useEffect(
    () => () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const jumpToLatest = () => {
    setFollowing(true);
    scrollToEnd(reduce || !smooth ? "auto" : "smooth");
  };

  const showJump = jumpButton && followOutput && !atLiveEdge;

  return (
    <div
      data-slot="message-scroller"
      className={cn("relative min-h-0 flex-1", className)}
      {...props}
    >
      <section
        ref={viewportRef}
        aria-label={label}
        {...restViewportProps}
        onScroll={(event) => {
          handleScroll();
          onViewportScroll?.(event);
        }}
        onWheel={(event) => {
          leaveLiveEdge();
          onViewportWheel?.(event);
        }}
        onTouchStart={(event) => {
          leaveLiveEdge();
          onViewportTouchStart?.(event);
        }}
        onKeyDown={(event) => {
          if (["ArrowUp", "PageUp", "Home"].includes(event.key)) {
            leaveLiveEdge();
          }
          onViewportKeyDown?.(event);
        }}
        className={cn(
          "h-full overflow-y-auto overscroll-contain outline-none [overflow-anchor:none] [scrollbar-gutter:stable] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          viewportClassName,
        )}
      >
        <div
          ref={contentRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          aria-busy={busy}
          className={contentClassName}
          {...contentProps}
        >
          {children}
        </div>
      </section>

      <AnimatePresence>
        {showJump ? (
          <motion.div
            key="jump"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: JUMP_IN }}
            exit={
              reduce
                ? { opacity: 0, transition: JUMP_OUT }
                : { opacity: 0, y: 8, scale: 0.95, transition: JUMP_OUT }
            }
            className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center"
          >
            <button
              type="button"
              onClick={jumpToLatest}
              aria-label="Jump to latest"
              title="Jump to latest"
              className="pointer-events-auto inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-popover text-on-surface-variant ring-1 ring-inset ring-border-strong outline-none transition-colors hover:bg-surface-container-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
