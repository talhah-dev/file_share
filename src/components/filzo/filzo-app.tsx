"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileUpload } from "@/components/ui/file-upload-2";
import { AnimatedLayout } from "@/components/ui/animated-layout";
import { AnimatedFooter } from "@/components/ui/animated-footer";
import type { GooeySearchOption } from "@/components/ui/gooey-search";
import { FilzoHero } from "@/components/filzo/filzo-hero";
import { FilzoPageLoader } from "@/components/filzo/filzo-page-loader";
import { FilzoToolbar } from "@/components/filzo/filzo-toolbar";
import { TextComposer } from "@/components/filzo/text-composer";
import { TextItemCard } from "@/components/filzo/text-item-card";
import { FileItemCard } from "@/components/filzo/file-item-card";
import { ItemPreviewDialog } from "@/components/filzo/item-preview-dialog";
import { FilzoToast } from "@/components/filzo/filzo-toast";
import { GooeySearch } from "@/components/ui/gooey-search";
import { useFilzoStore } from "@/hooks/use-filzo-store";
import { useNetworkLoader } from "@/lib/hooks/use-network-loader";
import { useThemeMode } from "@/lib/hooks/use-theme-mode";
import { buildShareLink, copyToClipboard, sharePayload } from "@/lib/filzo-utils";
import { EASE_OUT } from "@/lib/ease";
import type { PreviewTarget, SharedFileItem, SharedTextItem } from "@/types/filzo";

const FOOTER_HEADING = ["Filzo"];

export function FilzoApp() {
  const store = useFilzoStore();
  const theme = useThemeMode();
  const { showLoader, isOffline } = useNetworkLoader(store.isRefreshing, 350);

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [activeMenuItemId, setActiveMenuItemId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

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

  const handleCopyFileLink = async (item: SharedFileItem) => {
    const ok = await copyToClipboard(buildShareLink("file", item.id));
    store.showToast(ok ? "Link copied" : "Copy failed", ok ? "success" : "destructive");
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

  // Keep preview modal synced when pinning/deleting from inside it
  const resolvedPreview = useMemo<PreviewTarget | null>(() => {
    if (!previewTarget) return null;
    if (previewTarget.kind === "text") {
      const fresh = store.texts.find((t) => t.id === previewTarget.item.id);
      return fresh ? { kind: "text", item: fresh } : null;
    }
    const fresh = store.files.find((f) => f.id === previewTarget.item.id);
    return fresh ? { kind: "file", item: fresh } : null;
  }, [previewTarget, store.texts, store.files]);

  const listMeta = (
    <span className="rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[11px] text-on-surface-subtle ring-1 ring-inset ring-border dark:bg-white/[0.04]">
      {store.activeTab === "text" ? store.allTextsCount : store.allFilesCount}
    </span>
  );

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

  return (
    <>
      <FilzoPageLoader visible={showLoader} isOffline={isOffline} />

      <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col px-4 pb-14 sm:px-6">
        <FilzoHero />

        <main className="mt-4 flex flex-1 flex-col gap-5 sm:mt-6">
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
            userIp={store.userIp}
            isRefreshing={store.isRefreshing}
            onRefresh={store.refresh}
          />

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
                <TextComposer onlySameIp={store.onlySameIp} onSend={store.addText} />

                <AnimatedLayout<SharedTextItem>
                  items={store.texts}
                  view={store.viewMode}
                  onViewChange={store.setViewMode}
                  heading={store.onlySameIp ? "Same IP texts" : "Shared texts"}
                  meta={listMeta}
                  headerActions={searchControl}
                  activeItemId={activeMenuItemId}
                  layoutId="filzo-texts"
                  emptyState={
                    <div className="flex min-h-[140px] flex-col items-center justify-center gap-1 text-center text-[13px] text-on-surface-subtle">
                      <span>{store.searchQuery ? "No matching text." : "No text shared yet."}</span>
                      {store.onlySameIp && !store.searchQuery && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Showing only {store.userIp}
                        </span>
                      )}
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
                      onDelete={store.deleteText}
                      onOpen={(target) => setPreviewTarget({ kind: "text", item: target })}
                      onMenuOpenChange={handleMenuOpenChange}
                    />
                  )}
                />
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

                <AnimatedLayout<SharedFileItem>
                  items={store.files}
                  view={store.viewMode}
                  onViewChange={store.setViewMode}
                  heading={store.onlySameIp ? "Same IP files" : "Shared files"}
                  meta={listMeta}
                  headerActions={searchControl}
                  activeItemId={activeMenuItemId}
                  layoutId="filzo-files"
                  emptyState={
                    <div className="flex min-h-[140px] flex-col items-center justify-center gap-1 text-center text-[13px] text-on-surface-subtle">
                      <span>{store.searchQuery ? "No matching files." : "No files shared yet."}</span>
                      {store.onlySameIp && !store.searchQuery && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Showing only {store.userIp}
                        </span>
                      )}
                    </div>
                  }
                  renderItem={(item, view, index) => (
                    <FileItemCard
                      item={item}
                      view={view}
                      index={index}
                      now={store.now}
                      highlighted={highlightedId === item.id}
                      onCopyLink={handleCopyFileLink}
                      onDownload={store.downloadFile}
                      onTogglePin={store.togglePinFile}
                      onShare={handleShareFile}
                      onDelete={store.deleteFile}
                      onOpen={(target) => setPreviewTarget({ kind: "file", item: target })}
                      onMenuOpenChange={handleMenuOpenChange}
                    />
                  )}
                />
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
        now={store.now}
        onClose={() => setPreviewTarget(null)}
        onCopyText={handleCopyText}
        onCopyFileLink={handleCopyFileLink}
        onDownloadFile={store.downloadFile}
        onTogglePinText={store.togglePinText}
        onTogglePinFile={store.togglePinFile}
        onShareText={handleShareText}
        onShareFile={handleShareFile}
        onDeleteText={store.deleteText}
        onDeleteFile={store.deleteFile}
      />

      <FilzoToast toast={store.toast} />
    </>
  );
}
