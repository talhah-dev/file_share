"use client";

import { useEffect, useRef, useState } from "react";

export interface UseGlobalDropPasteOptions {
  onFiles: (files: File[]) => void;
  onText: (text: string) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function hasDraggedFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  return Array.from(dataTransfer.types).includes("Files");
}

function normalizePastedFile(file: File, index: number): File {
  const genericNames = new Set(["image.png", "image.jpg", "image.jpeg", "blob"]);
  if (file.name && !genericNames.has(file.name.toLowerCase())) {
    return file;
  }
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const extFromMime = file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const ext = extFromMime === "jpeg" ? "jpg" : extFromMime || "png";
  const suffix = index > 0 ? `-${index + 1}` : "";
  return new File([file], `pasted-${hh}-${mm}-${ss}${suffix}.${ext}`, {
    type: file.type || "application/octet-stream",
    lastModified: Date.now(),
  });
}

function extractClipboardFiles(clipboardData: DataTransfer): File[] {
  const collected: File[] = [];

  if (clipboardData.items && clipboardData.items.length > 0) {
    Array.from(clipboardData.items).forEach((item) => {
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) collected.push(file);
      }
    });
  } else if (clipboardData.files && clipboardData.files.length > 0) {
    collected.push(...Array.from(clipboardData.files));
  }

  return collected.map((file, index) => normalizePastedFile(file, index));
}

/**
 * Enables global file drag-and-drop (with flicker-free full-screen overlay state)
 * and global Ctrl/Cmd+V paste for both files/screenshots and plain text.
 */
export function useGlobalDropPaste({ onFiles, onText }: UseGlobalDropPasteOptions) {
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);
  const callbacksRef = useRef({ onFiles, onText });

  useEffect(() => {
    callbacksRef.current = { onFiles, onText };
  }, [onFiles, onText]);

  useEffect(() => {
    const resetDrag = () => {
      dragDepthRef.current = 0;
      setIsDraggingFiles(false);
    };

    const onDragEnter = (e: DragEvent) => {
      if (!hasDraggedFiles(e.dataTransfer)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingFiles(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasDraggedFiles(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasDraggedFiles(e.dataTransfer)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0 || e.relatedTarget === null) {
        resetDrag();
      }
    };

    // Capture phase always clears the overlay even when an inner dropzone calls stopPropagation().
    const onDropCapture = () => {
      if (dragDepthRef.current > 0) {
        resetDrag();
      }
    };

    // Bubble phase handles drops anywhere outside an inner FileUpload dropzone.
    const onDropBubble = (e: DragEvent) => {
      if (!hasDraggedFiles(e.dataTransfer)) return;
      e.preventDefault();
      resetDrag();
      const droppedFiles = Array.from(e.dataTransfer?.files ?? []);
      if (droppedFiles.length > 0) {
        callbacksRef.current.onFiles(droppedFiles);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dragDepthRef.current > 0) {
        resetDrag();
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      // Don't hijack pastes while a modal dialog is open.
      if (document.querySelector("dialog[open]")) return;

      const files = extractClipboardFiles(clipboardData);
      if (files.length > 0) {
        e.preventDefault();
        callbacksRef.current.onFiles(files);
        return;
      }

      // Let normal text pasting work inside inputs, textareas, and editable nodes.
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }

      const text = clipboardData.getData("text/plain").trim();
      if (text) {
        e.preventDefault();
        callbacksRef.current.onText(text);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDropCapture, true);
    window.addEventListener("drop", onDropBubble);
    window.addEventListener("dragend", resetDrag);
    window.addEventListener("blur", resetDrag);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("paste", onPaste);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDropCapture, true);
      window.removeEventListener("drop", onDropBubble);
      window.removeEventListener("dragend", resetDrag);
      window.removeEventListener("blur", resetDrag);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("paste", onPaste);
    };
  }, []);

  return { isDraggingFiles };
}
