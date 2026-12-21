"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function TextItemSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between gap-3 rounded-[14px] bg-item-bg px-4 py-3 ring-1 ring-inset ring-border"
    >
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4 rounded-[6px]" />
        <Skeleton className="h-3 w-20 rounded-[6px]" />
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
      </div>
    </div>
  );
}

export function FileItemSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between gap-3 rounded-[14px] bg-item-bg px-3.5 py-2.5 ring-1 ring-inset ring-border"
    >
      <Skeleton className="size-12 shrink-0 rounded-[11px]" />

      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-2/5 rounded-[6px]" />
        <Skeleton className="h-3 w-28 rounded-[6px]" />
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="size-8 rounded-full" />
      </div>
    </div>
  );
}

export function TextListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading shared texts"
      className="filzo-panel flex w-full flex-col gap-2.5 rounded-[16px] p-2.5"
    >
      {Array.from({ length: count }).map((_, index) => (
        <TextItemSkeleton key={index} />
      ))}
    </div>
  );
}

export function FileListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading shared files"
      className="filzo-panel flex w-full flex-col gap-2.5 rounded-[16px] p-2.5"
    >
      {Array.from({ length: count }).map((_, index) => (
        <FileItemSkeleton key={index} />
      ))}
    </div>
  );
}
