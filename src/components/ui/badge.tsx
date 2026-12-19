import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium leading-4 transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary/15 text-[#7c3aed] ring-1 ring-inset ring-primary/25 dark:text-[#d9b8ff]",
        secondary: "bg-surface-container text-on-surface-variant ring-1 ring-inset ring-border-strong",
        accent: "bg-secondary/15 text-secondary ring-1 ring-inset ring-secondary/25",
        muted: "bg-black/[0.04] text-muted-foreground ring-1 ring-inset ring-black/[0.07] dark:bg-white/[0.04] dark:ring-white/[0.07]",
        destructive: "bg-destructive/15 text-destructive ring-1 ring-inset ring-destructive/25",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

export interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
