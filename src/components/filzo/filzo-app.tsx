"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Trash2 } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload-2";
import { AnimatedLayout } from "@/components/ui/animated-layout";
import { AnimatedFooter } from "@/components/ui/animated-footer";
import { Particles } from "@/components/ui/particles";
import type { GooeySearchOption } from "@/components/ui/gooey-search";
import { FilzoHero } from "@/components/filzo/filzo-hero";
import { FilzoPageLoader } from "@/components/filzo/filzo-page-loader";
import { FilzoToolbar } from "@/components/filzo/filzo-toolbar";
import { TextComposer } from "@/components/filzo/text-composer";
import { TextItemCard } from "@/components/filzo/text-item-card";
import { FileItemCard } from "@/components/filzo/file-item-card";
import {
  FileGroupCard,
  type FileGroupEntry,
} from "@/components/filzo/file-group-card";
import { ItemPreviewDialog } from "@/components/filzo/item-preview-dialog";
import { DeleteAllDialog } from "@/components/filzo/delete-all-dialog";
import { QrCodeDialog } from "@/components/filzo/qr-code-dialog";
import { FullScreenDropOverlay } from "@/components/filzo/full-screen-drop-overlay";
import { OfflineBanner } from "@/components/filzo/offline-banner";
import { FilzoToast } from "@/components/filzo/filzo-toast";
import {
  FileListSkeleton,
  TextItemSkeleton,
  TextListSkeleton,
} from "@/components/filzo/list-skeletons";
import { GooeySearch } from "@/components/ui/gooey-search";
import { useChatUnreadCount } from "@/hooks/use-chat-unread";
import { useFilzoStore } from "@/hooks/use-filzo-store";
import { useGlobalDropPaste } from "@/hooks/use-global-drop-paste";
import { useNetworkLoader } from "@/lib/hooks/use-network-loader";
import { useThemeMode } from "@/lib/hooks/use-theme-mode";
import {
  buildShareLink,
  copyFileToClipboard,
  copyToClipboard,
  sharePayload,
} from "@/lib/filzo-utils";
import { EASE_OUT } from "@/lib/ease";
import type { PreviewTarget, SharedFileItem, SharedTextItem } from "@/types/filzo";

const FOOTER_HEADING = ["Filzo"];

type FileListEntry =
  | { kind: "single"; id: string; item: SharedFileItem }
  | FileGroupEntry;

export function FilzoApp() {
  const store = useFilzoStore();
  const { unreadCount, clearUnread } = useChatUnreadCount();
  const theme = useThemeMode();
  const { showLoader, isOffline } = useNetworkLoader(store.isRefreshing, 1500);

  const { isDraggingFiles } = useGlobalDropPaste({
    onFiles: (files) => {
      store.setActiveTab("files");
      store.addFiles(files);
    },
    onText: (text) => {
      store.setActiveTab("text");
      store.addText(text);
    },
  });

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [qrTarget, setQrTarget] = useState<PreviewTarget | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [activeMenuItemId, setActiveMenuItemId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // Deep-link support for QR code & Share links: /#text-<uuid> or /#file-<uuid>
  useEffect(() => {
    const openFromHash = async () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return;
      const match = hash.match(/^(text|file)-([0-9a-f-]{36})$/i);
      if (!match) return;

      const kind = match[1].toLowerCase() as "text" | "file";
      const id = match[2];

      store.setActiveTab(kind === "text" ? "text" : "files");

      if (kind === "text") {
        const cached = store.texts.find((t) => t.id === id);
        if (cached) {
          setPreviewTarget({ kind: "text", item: cached });
          return;
        }
        try {
          const res = await fetch(`/api/texts/${id}`);
          const data = await res.json();
          if (res.ok && data.ok && data.item) {
            setPreviewTarget({ kind: "text", item: data.item });
          } else {
            store.showToast("Shared text not found or expired", "destructive");
          }
        } catch {
          store.showToast("Could not open shared link", "destructive");
        }
      } else {
        const cached = store.files.find((f) => f.id === id);
        if (cached) {
          setPreviewTarget({ kind: "file", item: cached });
          return;
        }
        try {
          const res = await fetch(`/api/files/${id}`);
          const data = await res.json();
          if (res.ok && data.ok && data.item) {
            setPreviewTarget({ kind: "file", item: data.item });
          } else {
            store.showToast("Shared file not found or expired", "destructive");
          }
        } catch {
          store.showToast("Could not open shared link", "destructive");
        }
      }
    };

    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchOptions = useMemo<GooeySearchOption[]>(() => {
    if (store.activeTab === "text") {
      return store.texts.map((t) => ({
        id: t.id,
        label: t.content.length > 40 ? `${t.content.slice(0, 40)}…` : t.content,
      }));
    }
    return store.files.map((f) => ({ id: f.id, label: f.name }));
  }, [store.activeTab, store.texts, store.files]);

  const handleSelectSearchOption = (option: GooeySearchOption) => {
    setHighlightedId(option.id);
    window.setTimeout(() => setHighlightedId((curr) => (curr === option.id ? null : curr)), 1800);
    if (store.activeTab === "text") {
      const target = store.texts.find((t) => t.id === option.id);
      if (target) setPreviewTarget({ kind: "text", item: target });
    } else {
      const target = store.files.find((f) => f.id === option.id);
      if (target) setPreviewTarget({ kind: "file", item: target });
    }
  };

  const handleCopyText = async (item: SharedTextItem) => {
    const ok = await copyToClipboard(item.content);
    store.showToast(ok ? "Copied" : "Copy failed", ok ? "success" : "destructive");
  };

  const handleCopyFileContent = async (item: SharedFileItem) => {
    const result = await copyFileToClipboard(item);
    if (!result.ok) {
      store.showToast("Copy failed", "destructive");
      return;
    }
    if (result.mode === "image") {
      store.showToast("Image copied", "success");
    } else if (result.mode === "text") {
      store.showToast("Text copied", "success");
    } else if (item.category === "pdf" || item.category === "doc" || item.category === "archive") {
      store.showToast("Link copied (browser can't copy this file directly)", "default");
    } else {
      store.showToast("Link copied", "success");
    }
  };

  const handleShareGroup = async (group: FileGroupEntry) => {
    const result = await sharePayload(
      group.label,
      `${group.label} (${group.items.length} files)`,
      buildShareLink("group", group.groupId),
    );
    if (result === "copied") store.showToast("Group link copied", "success");
  };

  const handleQrGroup = (group: FileGroupEntry) => {
    if (group.items[0]) setQrTarget({ kind: "file", item: group.items[0] });
  };

  const handleShareText = async (item: SharedTextItem) => {
    const result = await sharePayload("Filzo", item.content, buildShareLink("text", item.id));
    if (result === "copied") store.showToast("Share link copied", "success");
  };

  const handleShareFile = async (item: SharedFileItem) => {
    const result = await sharePayload(item.name, item.name, buildShareLink("file", item.id));
    if (result === "copied") store.showToast("Share link copied", "success");
  };

  const handleMenuOpenChange = (id: string, open: boolean) => {
    setActiveMenuItemId((curr) => {
      if (open) return id;
      return curr === id ? null : curr;
    });
  };

  const imageFiles = useMemo(
    () => store.files.filter((f) => Boolean(f.previewUrl)),
    [store.files],
  );

  // Collapse files sharing a groupId into a single FileGroupCard
  const fileEntries = useMemo<FileListEntry[]>(() => {
    const groups = new Map<string, SharedFileItem[]>();
    const entries: FileListEntry[] = [];

    for (const file of store.files) {
      if (file.groupId) {
        const list = groups.get(file.groupId) ?? [];
        list.push(file);
        groups.set(file.groupId, list);
      }
    }

    const emittedGroups = new Set<string>();
    for (const file of store.files) {
      if (file.groupId) {
        if (emittedGroups.has(file.groupId)) continue;
        emittedGroups.add(file.groupId);
        const items = groups.get(file.groupId) ?? [file];
        if (items.length === 1) {
          entries.push({ kind: "single", id: items[0].id, item: items[0] });
        } else {
          entries.push({
            kind: "group",
            id: `group:${file.groupId}`,
            groupId: file.groupId,
            label: items[0].groupLabel || `${items.length} files`,
            items,
            pinned: items.some((i) => i.pinned),
            sameIpOnly: items.every((i) => i.sameIpOnly),
            totalSize: items.reduce((sum, i) => sum + i.size, 0),
            createdAt: Math.max(...items.map((i) => i.createdAt)),
          });
        }
      } else {
        entries.push({ kind: "single", id: file.id, item: file });
      }
    }

    return entries;
  }, [store.files]);

  // Keep preview modal synced when pinning/deleting from inside it,
  // while still supporting direct QR deep-links before the full list finishes loading.
  const resolvedPreview = useMemo<PreviewTarget | null>(() => {
    if (!previewTarget) return null;
    if (previewTarget.kind === "text") {
      const fresh = store.texts.find((t) => t.id === previewTarget.item.id);
      return fresh ? { kind: "text", item: fresh } : previewTarget;
    }
    const fresh = store.files.find((f) => f.id === previewTarget.item.id);
    return fresh ? { kind: "file", item: fresh } : previewTarget;
  }, [previewTarget, store.texts, store.files]);

  const activeCount = store.activeTab === "text" ? store.allTextsCount : store.allFilesCount;

  const searchControl = (
    <GooeySearch
      value={store.searchQuery}
      onQueryChange={store.setSearchQuery}
      options={searchOptions}
      onSelectOption={handleSelectSearchOption}
      placeholder={store.activeTab === "text" ? "Filter text…" : "Filter files…"}
      buttonLabel="Search"
    />
  );

  const deleteAllButton = (
    <AnimatePresence initial={false}>
      {activeCount > 0 && (
        <motion.button
          key="delete-all-btn"
          type="button"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
          onClick={() => setDeleteAllOpen(true)}
          aria-label={store.activeTab === "text" ? "Delete all texts" : "Delete all files"}
          title={store.activeTab === "text" ? "Delete all texts" : "Delete all files"}
          className="filzo-surface-interactive inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[11px] text-muted-foreground outline-none transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="size-4" />
        </motion.button>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0">
        <Particles
          particleColors={
            theme === "dark"
              ? ["#FFFFFF", "#A963FE", "#FF9FFC"]
              : ["#141118", "#7C3AED"]
          }
          particleCount={200}
          particleSpread={10}
          speed={0.1}
          particleBaseSize={68}
          glow={0.35}
          twinkle={0.3}
          opacity={0.4}
          moveParticlesOnHover
          hoverEffect="parallax"
          clickBurst
          lightMode={theme !== "dark"}
        />
      </div>

      <OfflineBanner />
      <FilzoPageLoader visible={showLoader} isOffline={isOffline} />
      <FullScreenDropOverlay visible={isDraggingFiles} onlySameIp={store.onlySameIp} />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-14 sm:px-6">
        <FilzoHero />

        <main className="mt-8 flex flex-1 flex-col gap-5 sm:mt-6">
          <FilzoToolbar
            activeTab={store.activeTab}
            onTabChange={(tab) => {
              setActiveMenuItemId(null);
              store.setActiveTab(tab);
            }}
            textCount={store.allTextsCount}
            fileCount={store.allFilesCount}
            onlySameIp={store.onlySameIp}
            onToggleSameIp={store.setOnlySameIp}
            roomCode={store.roomCode}
            roomName={store.roomName}
            onEnterRoom={(room) => store.setRoomCode(room ? room.id : null, room ? room.name : null)}
            onToast={store.showToast}
            unreadChatCount={unreadCount}
            onOpenChat={clearUnread}
            userIp={store.userIp}
            isRefreshing={store.isRefreshing}
            onRefresh={store.refresh}
          />

          {store.roomCode && (
            <div className="flex items-center justify-between gap-2 rounded-[12px] bg-primary/10 px-3.5 py-2 text-[12.5px] ring-1 ring-inset ring-primary/25">
              <span className="truncate font-medium text-foreground">
                Private room{" "}
                <span className="font-semibold text-primary">
                  {store.roomName || "Unlocked"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => store.setRoomCode(null)}
                className="shrink-0 cursor-pointer rounded-full px-2 py-0.5 text-[11.5px] font-medium text-on-surface-variant transition-colors hover:bg-white/[0.08] hover:text-foreground"
              >
                Leave
              </button>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {store.activeTab === "text" ? (
              <motion.section
                key="text-panel"
                aria-label="Share text"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="flex flex-col gap-6"
              >
                <TextComposer
                  onlySameIp={store.onlySameIp}
                  expanded={
                    !store.isTextsLoading &&
                    !store.isSendingText &&
                    store.allTextsCount === 0 &&
                    !store.searchQuery.trim()
                  }
                  onSend={store.addText}
                />

                {store.isTextsLoading ? (
                  <TextListSkeleton count={3} />
                ) : store.isSendingText && store.allTextsCount === 0 ? (
                  <div
                    role="status"
                    aria-label="Sending text"
                    className="filzo-panel w-full rounded-[16px] p-2.5"
                  >
                    <TextItemSkeleton />
                  </div>
                ) : (
                  (store.allTextsCount > 0 || store.searchQuery.trim().length > 0) && (
                    <div className="flex flex-col gap-2.5">
                      {store.isSendingText && (
                        <div role="status" aria-label="Sending text" className="filzo-panel rounded-[16px] p-2.5">
                          <TextItemSkeleton />
                        </div>
                      )}
                      <AnimatedLayout<SharedTextItem>
                        items={store.texts}
                        view={store.viewMode}
                        onViewChange={store.setViewMode}
                        headerLeft={searchControl}
                        headerActions={deleteAllButton}
                        activeItemId={activeMenuItemId}
                        layoutId="filzo-texts"
                        emptyState={
                          <div className="flex min-h-[120px] items-center justify-center text-[13px] text-on-surface-subtle">
                            No matching text.
                          </div>
                        }
                        renderItem={(item, view, index) => (
                          <TextItemCard
                            item={item}
                            view={view}
                            index={index}
                            now={store.now}
                            highlighted={highlightedId === item.id}
                            onCopy={handleCopyText}
                            onTogglePin={store.togglePinText}
                            onShare={handleShareText}
                            onQrCode={(target) => setQrTarget({ kind: "text", item: target })}
                            onDelete={store.deleteText}
                            onOpen={(target) => setPreviewTarget({ kind: "text", item: target })}
                            onMenuOpenChange={handleMenuOpenChange}
                          />
                        )}
                      />
                    </div>
                  )
                )}
              </motion.section>
            ) : (
              <motion.section
                key="files-panel"
                aria-label="Share files"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="flex flex-col gap-6"
              >
                <FileUpload
                  sameIpOnly={store.onlySameIp}
                  files={store.uploadQueue}
                  onFilesAdded={store.addFiles}
                  onFileRemove={store.removeQueueItem}
                />

                {store.isFilesLoading ? (
                  <FileListSkeleton count={3} />
                ) : (
                  (store.allFilesCount > 0 || store.searchQuery.trim().length > 0) && (
                    <AnimatedLayout<FileListEntry>
                      items={fileEntries}
                      view={store.viewMode}
                      onViewChange={store.setViewMode}
                      headerLeft={searchControl}
                      headerActions={deleteAllButton}
                      activeItemId={activeMenuItemId}
                      layoutId="filzo-files"
                      emptyState={
                        <div className="flex min-h-[120px] items-center justify-center text-[13px] text-on-surface-subtle">
                          No matching files.
                        </div>
                      }
                      renderItem={(entry, view, index) =>
                        entry.kind === "group" ? (
                          <FileGroupCard
                            group={entry}
                            view={view}
                            index={index}
                            now={store.now}
                            highlightedId={highlightedId}
                            onDownloadGroup={store.downloadFileGroup}
                            onTogglePinGroup={store.togglePinFileGroup}
                            onDeleteGroup={store.deleteFileGroup}
                            onShareGroup={handleShareGroup}
                            onQrGroup={handleQrGroup}
                            onCopyFile={handleCopyFileContent}
                            onDownloadFile={store.downloadFile}
                            onTogglePinFile={store.togglePinFile}
                            onShareFile={handleShareFile}
                            onQrFile={(target) => setQrTarget({ kind: "file", item: target })}
                            onDeleteFile={store.deleteFile}
                            onOpenFile={(target) => setPreviewTarget({ kind: "file", item: target })}
                            onMenuOpenChange={handleMenuOpenChange}
                          />
                        ) : (
                          <FileItemCard
                            item={entry.item}
                            view={view}
                            index={index}
                            now={store.now}
                            highlighted={highlightedId === entry.item.id}
                            onCopyLink={handleCopyFileContent}
                            onDownload={store.downloadFile}
                            onTogglePin={store.togglePinFile}
                            onShare={handleShareFile}
                            onQrCode={(target) => setQrTarget({ kind: "file", item: target })}
                            onDelete={store.deleteFile}
                            onOpen={(target) => setPreviewTarget({ kind: "file", item: target })}
                            onMenuOpenChange={handleMenuOpenChange}
                          />
                        )
                      }
                    />
                  )
                )}
              </motion.section>
            )}
          </AnimatePresence>
        </main>
      </div>

      <AnimatedFooter
        headingLines={FOOTER_HEADING}
        className="min-h-[260px] sm:min-h-[340px]"
        background={theme === "dark" ? "#120F17" : "#F6F4F9"}
        textColor={theme === "dark" ? "#FFFFFF" : "#141118"}
        charColor={theme === "dark" ? "#4B3B63" : "#CFC5DF"}
        hoverColor="#A963FE"
        hoverCharColor={theme === "dark" ? "#120F17" : "#FFFFFF"}
      />

      <ItemPreviewDialog
        target={resolvedPreview}
        imageFiles={imageFiles}
        now={store.now}
        onClose={() => {
          setPreviewTarget(null);
          if (window.location.hash.startsWith("#text-") || window.location.hash.startsWith("#file-")) {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
          }
        }}
        onSelectFile={(file) => setPreviewTarget({ kind: "file", item: file })}
        onCopyText={handleCopyText}
        onCopyFileLink={handleCopyFileContent}
        onDownloadFile={store.downloadFile}
        onTogglePinText={store.togglePinText}
        onTogglePinFile={store.togglePinFile}
        onShareText={handleShareText}
        onShareFile={handleShareFile}
        onQrCode={setQrTarget}
        onDeleteText={store.deleteText}
        onDeleteFile={store.deleteFile}
      />

      <QrCodeDialog
        target={qrTarget}
        onClose={() => setQrTarget(null)}
        onToast={store.showToast}
      />

      <DeleteAllDialog
        open={deleteAllOpen}
        tab={store.activeTab}
        count={activeCount}
        onCancel={() => setDeleteAllOpen(false)}
        onConfirm={() => {
          if (store.activeTab === "text") store.clearTexts();
          else store.clearFiles();
          setPreviewTarget(null);
        }}
      />

      <FilzoToast toast={store.toast} />
    </>
  );
}
