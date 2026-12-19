"use client";

import React, { useState } from "react";
import { motion, LayoutGroup, AnimatePresence, type Transition } from "motion/react";
import { List, LayoutGrid, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ViewMode } from "@/types/filzo";

export type { ViewMode };

// ─── Constants (hoisted – zero per-render cost) ──────────────────────────────

const S: Transition = { type: "spring", stiffness: 400, damping: 32, mass: 0.8 };
const S_TAB: Transition = { type: "spring", stiffness: 500, damping: 35, mass: 0.6 };
const PACK_X = 28;
const RESET = { rotate: 0, x: 0, y: 0, scale: 1 };
const GPU: React.CSSProperties = {
  willChange: "transform",
  transform: "translateZ(0)",
  backfaceVisibility: "hidden",
};

const TABS: { mode: ViewMode; label: string; icon: React.ElementType }[] = [
  { mode: "list", label: "List view", icon: List },
  { mode: "card", label: "Card view", icon: LayoutGrid },
  { mode: "pack", label: "Pack view", icon: Layers },
];

const GRID_CLS: Record<ViewMode, string> = {
  list: "flex flex-col gap-2.5",
  card: "grid grid-cols-1 sm:grid-cols-2 gap-3",
  pack: "relative h-64 flex items-center justify-center my-2",
};

const WRAP_CLS: Record<ViewMode, string> = {
  list: "p-2.5",
  card: "p-3",
  pack: "px-3 py-5",
};

// ─── Sub-components ──────────────────────────────────────────────────────────

const ViewTab = React.memo(function ViewTab({
  active,
  label,
  indicatorId,
  onClick,
  icon: Icon,
}: {
  active: boolean;
  label: string;
  indicatorId: string;
  onClick: () => void;
  icon: React.ElementType;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "relative flex items-center justify-center rounded-[8px] px-2.5 py-1.5 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
        active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active && (
        <motion.span
          layoutId={indicatorId}
          className="absolute inset-0 rounded-[8px] bg-primary"
          transition={S_TAB}
          style={GPU}
        />
      )}
      <Icon
        size={14}
        strokeWidth={2}
        className={cn("relative z-10 transition-transform duration-200", active && "scale-105")}
      />
    </button>
  );
});

// ─── Main component ──────────────────────────────────────────────────────────

export interface AnimatedLayoutItem {
  id: string;
}

export interface AnimatedLayoutProps<T extends AnimatedLayoutItem> {
  items: T[];
  defaultView?: ViewMode;
  view?: ViewMode;
  onViewChange?: (view: ViewMode) => void;
  heading?: React.ReactNode;
  meta?: React.ReactNode;
  headerLeft?: React.ReactNode;
  headerCenter?: React.ReactNode;
  headerActions?: React.ReactNode;
  emptyState?: React.ReactNode;
  activeItemId?: string | null;
  layoutId?: string;
  className?: string;
  renderItem: (item: T, view: ViewMode, index: number) => React.ReactNode;
}

/**
 * Animated Layout (user-provided component, adapted for Filzo)
 * Supports List, Card, and Pack views with spring layout transitions and
 * a 3-icon switcher in the top-right corner.
 */
export function AnimatedLayout<T extends AnimatedLayoutItem>({
  items,
  defaultView = "list",
  view: controlledView,
  onViewChange,
  heading,
  meta,
  headerLeft,
  headerCenter,
  headerActions,
  emptyState,
  activeItemId,
  layoutId = "filzo-layout",
  className,
  renderItem,
}: AnimatedLayoutProps<T>) {
  const [internalView, setInternalView] = useState<ViewMode>(defaultView);
  const view = controlledView ?? internalView;
  const setView = (next: ViewMode) => {
    if (controlledView === undefined) setInternalView(next);
    onViewChange?.(next);
  };

  const len = items.length;
  const packItems = view === "pack" ? items.slice(0, 7) : items;
  const packLen = packItems.length;

  return (
    <div className={cn("w-full select-none", className)}>
      <div className="flex w-full flex-col gap-3">
        <div
          className={cn(
            "flex w-full flex-wrap items-center justify-between gap-3",
            headerCenter && "grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr]",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {headerLeft}
            {heading && (
              <h2 className="truncate text-[15px] font-medium tracking-[-0.015em] text-on-surface-variant">
                {heading}
              </h2>
            )}
            {meta}
          </div>

          {headerCenter && (
            <div className="order-3 col-span-2 flex items-center justify-center sm:order-none sm:col-span-1">
              {headerCenter}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2 justify-self-end">
            <nav
              aria-label="Change layout"
              className="filzo-surface flex w-fit shrink-0 items-center gap-0.5 rounded-[11px] p-1"
            >
              {TABS.map((t) => (
                <ViewTab
                  key={t.mode}
                  active={view === t.mode}
                  label={t.label}
                  indicatorId={`${layoutId}-active-tab`}
                  onClick={() => setView(t.mode)}
                  icon={t.icon}
                />
              ))}
            </nav>
            {headerActions}
          </div>
        </div>

        <div
          className={cn(
            "filzo-panel relative w-full rounded-[16px] overflow-visible",
            WRAP_CLS[view],
          )}
        >
          {len === 0 ? (
            emptyState ?? (
              <div className="flex min-h-[140px] items-center justify-center text-[13px] text-on-surface-subtle">
                Nothing here yet.
              </div>
            )
          ) : (
            <LayoutGroup id={layoutId}>
              <motion.div
                layout
                transition={S}
                style={GPU}
                className={cn("relative w-full", GRID_CLS[view])}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {packItems.map((item, i) => {
                    const isMenuActive = activeItemId === item.id;
                    const offset = i - (packLen - 1) / 2;
                    const packRotate = offset * 3.2;
                    const packX = offset * PACK_X;
                    const packY = Math.abs(offset) * 4;
                    const zIndex = isMenuActive
                      ? 60
                      : view === "pack"
                        ? packLen - i
                        : 1;

                    return (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, scale: 0.96 }}
                        exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16 } }}
                        animate={
                          view === "pack"
                            ? { opacity: 1, scale: 1 - Math.abs(offset) * 0.03, rotate: packRotate, x: packX, y: packY }
                            : { opacity: 1, ...RESET }
                        }
                        whileHover={
                          view === "pack"
                            ? { y: packY - 10, scale: 1.02, rotate: 0, zIndex: 40 }
                            : undefined
                        }
                        transition={S}
                        style={{ ...GPU, zIndex }}
                        className={cn(
                          "relative overflow-visible",
                          view === "pack" ? "absolute w-[236px] max-w-[78vw] sm:w-[256px]" : "w-full",
                        )}
                      >
                        {renderItem(item, view, i)}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            </LayoutGroup>
          )}
        </div>
      </div>
    </div>
  );
}

export default AnimatedLayout;
