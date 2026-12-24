"use client";

import React, { useRef, useState, useCallback } from "react";
import {
  CloudUpload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Globe,
  Layers,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileTypeIcon } from "@/components/filzo/file-type-icon";
import { formatFileSize, getFileCategory, getFileExtension } from "@/lib/filzo-utils";
import { cn } from "@/lib/utils";

export type FileStatus = "idle" | "uploading" | "success" | "error";

export interface FileUploadItem {
  id: string;
  file: File;
  progress: number;
  status: FileStatus;
  errorMessage?: string;
}

export interface FileUploadProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onDrop"> {
  onFilesAdded?: (
    files: File[],
    options?: { asGroup?: boolean; groupLabel?: string },
  ) => void;
  onFileRemove?: (id: string) => void;
  sameIpOnly?: boolean;
  accept?: string;
  files?: FileUploadItem[];
}

/**
 * File Upload 2 (Watermelon UI)
 * Adapted to Filzo dark tonal surfaces with zero file-size caps,
 * any file type support, custom file-type logos, and a multi-file group staging bar.
 */
export function FileUpload({
  onFilesAdded,
  onFileRemove,
  sameIpOnly = false,
  accept,
  files = [],
  className,
  ...props
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [groupLabel, setGroupLabel] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ingestFiles = useCallback(
    (incoming: File[]) => {
      if (incoming.length === 0) return;
      if (incoming.length === 1 && stagedFiles.length === 0) {
        onFilesAdded?.(incoming, { asGroup: false });
        return;
      }
      setStagedFiles((prev) => [...prev, ...incoming]);
    },
    [onFilesAdded, stagedFiles.length],
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        ingestFiles(Array.from(e.dataTransfer.files));
      }
    },
    [ingestFiles],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        ingestFiles(Array.from(e.target.files));
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [ingestFiles],
  );

  const sendStaged = (asGroup: boolean) => {
    if (stagedFiles.length === 0) return;
    onFilesAdded?.(stagedFiles, {
      asGroup,
      groupLabel: asGroup ? groupLabel.trim() || undefined : undefined,
    });
    setStagedFiles([]);
    setGroupLabel("");
  };

  return (
    <div className={cn("w-full space-y-3", className)} {...props}>
      <Card
        className={cn(
          "group relative w-full cursor-pointer overflow-hidden rounded-[16px] bg-surface-low p-2 transition-colors duration-150",
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <CardContent
          className={cn(
            "relative z-10 flex min-h-[196px] flex-col items-center justify-center rounded-[12px] border border-dashed px-5 py-7 text-center transition-colors duration-150",
            isDragging
              ? "border-primary bg-primary/[0.08]"
              : "border-white/[0.12] bg-surface-container/45 hover:border-white/[0.2] hover:bg-surface-container/75",
          )}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            multiple
            accept={accept}
            onChange={handleFileSelect}
            aria-label="Upload files"
          />

          <div
            className={cn(
              "mb-3.5 flex size-12 items-center justify-center rounded-[14px] ring-1 ring-inset transition-colors duration-150",
              isDragging
                ? "bg-primary/20 text-[#e4cdff] ring-primary/40"
                : "bg-surface-container text-primary ring-white/[0.08] group-hover:bg-surface-container-hover",
            )}
          >
            <CloudUpload className="size-5" strokeWidth={1.9} />
          </div>

          <p className="text-[15px] font-medium tracking-[-0.015em] text-foreground">
            Drop files{" "}
            <span className="font-normal text-muted-foreground">or click to browse</span>
          </p>

          <p className="mt-1 text-[12.5px] text-on-surface-subtle">
            Any type · No size limit · 30d expiry
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              className="filzo-btn-secondary pointer-events-none h-8 rounded-[10px] px-3.5 text-[12.5px] font-medium"
            >
              Choose files
            </Button>

            <Badge
              variant={sameIpOnly ? "default" : "muted"}
              className="h-8 rounded-[10px] px-2.5 text-[11.5px]"
            >
              {sameIpOnly ? (
                <>
                  <Lock className="size-3" /> Same IP
                </>
              ) : (
                <>
                  <Globe className="size-3" /> Global
                </>
              )}
            </Badge>
          </div>
        </CardContent>

        {/* Staging bar when 2+ files are selected/dropped */}
        {stagedFiles.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="filzo-panel mt-2 space-y-2.5 rounded-[12px] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-foreground">
                <Layers className="size-3.5 text-primary" />
                <span>{stagedFiles.length} files ready</span>
                <span className="font-mono text-[11px] font-normal text-on-surface-subtle">
                  {formatFileSize(stagedFiles.reduce((sum, f) => sum + f.size, 0))}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStagedFiles([]);
                  setGroupLabel("");
                }}
                aria-label="Cancel staged files"
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-white/[0.08] hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {stagedFiles.slice(0, 6).map((f, idx) => (
                <span
                  key={`${f.name}-${idx}`}
                  className="max-w-[160px] truncate rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] text-on-surface-variant"
                >
                  {f.name}
                </span>
              ))}
              {stagedFiles.length > 6 && (
                <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-[11px] text-on-surface-subtle">
                  +{stagedFiles.length - 6} more
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                value={groupLabel}
                maxLength={80}
                onChange={(e) => setGroupLabel(e.target.value)}
                placeholder={`Group name (optional, e.g. "${stagedFiles.length} files")`}
                aria-label="Group name"
                className="h-9 flex-1 rounded-[10px] bg-surface-container px-3 text-[13px] text-foreground placeholder:text-on-surface-subtle ring-1 ring-inset ring-border outline-none focus:ring-primary/45"
              />
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendStaged(false)}
                  className="filzo-surface-interactive inline-flex h-9 cursor-pointer items-center justify-center rounded-[10px] px-3 text-[12.5px] font-medium text-on-surface-variant"
                >
                  Send separately
                </button>
                <button
                  type="button"
                  onClick={() => sendStaged(true)}
                  className="filzo-btn-primary inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3.5 text-[12.5px] font-semibold"
                >
                  <Layers className="size-3.5" />
                  Send as group
                </button>
              </div>
            </div>
          </div>
        )}

        {files.length > 0 && (
          <div className="mt-2 space-y-2 px-1.5 pb-1">
            <div className="flex items-center justify-between px-1">
              <span className="text-[12px] font-medium text-muted-foreground">Queue</span>
              <span className="font-mono text-[11px] text-on-surface-subtle">
                {files.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {files.map((item) => {
                const category = getFileCategory(item.file.name, item.file.type);
                const ext = getFileExtension(item.file.name);
                return (
                  <div
                    key={item.id}
                    onClick={(e) => e.stopPropagation()}
                    className="filzo-surface relative flex items-center gap-3 overflow-hidden rounded-[12px] px-3 py-2"
                  >
                    {item.status === "uploading" && (
                      <div className="absolute bottom-0 left-0 h-[2px] w-full bg-white/[0.06]">
                        <div
                          className="h-full bg-primary transition-all duration-200 ease-out"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    )}

                    <FileTypeIcon category={category} extension={ext} size="sm" />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-foreground">
                        {item.file.name}
                      </p>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-on-surface-subtle">
                        <span>{formatFileSize(item.file.size)}</span>
                        {item.errorMessage && (
                          <>
                            <span>•</span>
                            <span className="truncate text-destructive">{item.errorMessage}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {item.status === "uploading" && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {Math.round(item.progress)}%
                        </span>
                      )}
                      {item.status === "success" && (
                        <Badge variant="default">
                          <CheckCircle2 className="size-3" /> Done
                        </Badge>
                      )}
                      {item.status === "error" && (
                        <Badge variant="destructive">
                          <AlertCircle className="size-3" /> Error
                        </Badge>
                      )}
                      {onFileRemove && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => onFileRemove(item.id)}
                          aria-label={`Remove ${item.file.name}`}
                          className="text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
