"use client";

import React from "react";
import { Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface DropdownMenu5Item {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconHoverClassName?: string;
  shortcut?: string;
  variant?: "default" | "destructive";
  separatorBefore?: boolean;
  onSelect: () => void;
}

export interface DropdownMenu5Props {
  items: DropdownMenu5Item[];
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  triggerLabel?: string;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/**
 * Dropdown Menu 5 (Watermelon UI style)
 * Triggered by the circular `+` button, opening a crisp animated list
 * with hover icon micro-interactions and separators.
 */
export function DropdownMenu5({
  items,
  side = "bottom",
  align = "end",
  triggerLabel = "More actions",
  onOpenChange,
  className,
}: DropdownMenu5Props) {
  return (
    <DropdownMenu onOpenChange={(open) => onOpenChange?.(open)}>
      <DropdownMenuTrigger
        aria-label={triggerLabel}
        title={triggerLabel}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container text-on-surface-variant ring-1 ring-inset ring-border-strong transition-all duration-150",
          "hover:bg-surface-container-hover hover:text-foreground",
          "data-[popup-open]:bg-primary data-[popup-open]:text-primary-foreground data-[popup-open]:ring-primary/50 data-[popup-open]:[&_svg]:rotate-45",
          "focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Plus className="size-3.5 transition-transform duration-200" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={align}
        side={side}
        sideOffset={8}
        className="w-48"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuGroup>
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {item.separatorBefore && <DropdownMenuSeparator />}
              <DropdownMenuItem
                variant={item.variant}
                onClick={(e) => {
                  e.stopPropagation();
                  item.onSelect();
                }}
              >
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center transition-all duration-200 [&_svg]:size-3.5",
                    item.variant === "destructive"
                      ? "text-destructive group-data-[highlighted]:translate-x-0.5 group-data-[highlighted]:scale-110"
                      : "text-muted-foreground group-data-[highlighted]:text-foreground",
                    item.iconHoverClassName,
                  )}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
                {item.shortcut && (
                  <DropdownMenuShortcut>{item.shortcut}</DropdownMenuShortcut>
                )}
              </DropdownMenuItem>
            </React.Fragment>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default DropdownMenu5;
