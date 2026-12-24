"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  Eye,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggler } from "@/components/ui/theme-toggler";
import { formatFileSize, formatRelativeTime } from "@/lib/filzo-utils";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";

interface DashboardStats {
  ok: true;
  admin: { email: string; role: string };
  kpis: {
    liveVisitors: number;
    totalVisits: number;
    visitsToday: number;
    uniqueToday: number;
    texts: number;
    files: number;
    sameIpFiles: number;
    storageBytes: number;
    fileGroups: number;
    chatMessages: number;
    voiceNotes: number;
    reactions: number;
    chatRooms: number;
    shareRooms: number;
  };
  trend: {
    day: string;
    label: string;
    visits: number;
    texts: number;
    files: number;
    chats: number;
  }[];
  recent: {
    rooms: { id: string; name: string; kind: string; createdAt: number; expiresAt: number }[];
    files: {
      id: string;
      name: string;
      size: number;
      category: string;
      sameIpOnly: boolean;
      roomCode: string | null;
      createdAt: number;
    }[];
    texts: {
      id: string;
      preview: string;
      sameIpOnly: boolean;
      roomCode: string | null;
      createdAt: number;
    }[];
    chats: {
      id: string;
      senderName: string;
      scope: string;
      kind: string;
      preview: string;
      createdAt: number;
    }[];
  };
  serverTime: number;
}

type TrendMetric = "visits" | "files" | "texts" | "chats";
type InspectorTab = "rooms" | "files" | "texts" | "chats";

interface InspectedRoomData {
  room: { id: string; name: string; kind: string; createdAt: number; expiresAt: number };
  messages: {
    id: string;
    senderName: string;
    kind: string;
    content: string;
    audioUrl: string | null;
    createdAt: number;
  }[];
  files: {
    id: string;
    name: string;
    size: number;
    category: string;
    sameIpOnly: boolean;
    createdAt: number;
  }[];
  texts: {
    id: string;
    content: string;
    sameIpOnly: boolean;
    createdAt: number;
  }[];
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 420;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + diff * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{display.toLocaleString()}</>;
}

export function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("visits");
  const [tab, setTab] = useState<InspectorTab>("rooms");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearKind, setConfirmClearKind] = useState<InspectorTab | "all" | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [inspectedRoom, setInspectedRoom] = useState<InspectedRoomData | null>(null);
  const [loadingRoomId, setLoadingRoomId] = useState<string | null>(null);

  const loadStats = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const res = await fetch("/api/admin/stats", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/auth");
          return;
        }
        const data = (await res.json()) as DashboardStats;
        if (res.ok && data.ok) setStats(data);
      } catch {
        setNotice("Failed to refresh stats");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    const initial = window.setTimeout(() => {
      loadStats(false);
    }, 0);
    const interval = window.setInterval(() => loadStats(false), 15_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [loadStats]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/auth");
    router.refresh();
  };

  const handleCleanup = async () => {
    setCleaning(true);
    try {
      const res = await fetch("/api/admin/cleanup", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.ok) {
        const total =
          (data.deletedTexts ?? 0) +
          (data.deletedFiles ?? 0) +
          (data.deletedChats ?? 0) +
          (data.deletedRooms ?? 0);
        setNotice(total > 0 ? `Cleaned ${total} expired items` : "Nothing expired to clean");
        await loadStats(false);
      }
    } finally {
      setCleaning(false);
    }
  };

  const handleDeleteItem = async (kind: "room" | "file" | "text" | "chat", id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/items/${kind}/${id}`, { method: "DELETE" });
      if (res.ok) {
        setNotice(`Deleted ${kind}`);
        await loadStats(false);
      } else {
        setNotice(`Failed to delete ${kind}`);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleBulkDelete = async (kind: InspectorTab | "all") => {
    setClearingAll(true);
    try {
      const res = await fetch(`/api/admin/items/${kind}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setNotice(
          kind === "all"
            ? `Cleared all data (${data.deletedCount} items)`
            : `Deleted all ${kind} (${data.deletedCount})`,
        );
        setConfirmClearKind(null);
        await loadStats(false);
      } else {
        setNotice(data.error || `Failed to delete ${kind}`);
      }
    } finally {
      setClearingAll(false);
    }
  };

  const handleInspectRoom = async (roomId: string) => {
    setLoadingRoomId(roomId);
    try {
      const res = await fetch(`/api/admin/rooms/${roomId}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setInspectedRoom({
          room: data.room,
          messages: data.messages ?? [],
          files: data.files ?? [],
          texts: data.texts ?? [],
        });
      } else {
        setNotice(data.error || "Failed to open room");
      }
    } finally {
      setLoadingRoomId(null);
    }
  };

  const maxTrend = stats
    ? Math.max(1, ...stats.trend.map((d) => d[trendMetric]))
    : 1;

  const now = stats?.serverTime ?? null;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8">
      {/* Header */}
      <header className="filzo-panel flex flex-wrap items-center justify-between gap-3 rounded-[16px] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-[11px] bg-primary/15 text-primary ring-1 ring-inset ring-primary/30">
            <Shield className="size-4" />
          </div>
          <div>
            <h1 className="text-[16px] font-semibold leading-tight tracking-[-0.02em] text-foreground">
              Filzo<span className="text-primary">.</span> Admin
            </h1>
            <p className="text-[11.5px] text-on-surface-subtle">
              {stats?.admin.email || "Dashboard"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCleanup}
            disabled={cleaning}
            title="Purge expired items"
            className="filzo-surface-interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-on-surface-variant disabled:opacity-60"
          >
            <Sparkles className={cn("size-3.5 text-primary", cleaning && "animate-spin")} />
            <span className="hidden sm:inline">Cleanup</span>
          </button>

          <button
            type="button"
            onClick={() => loadStats(true)}
            disabled={refreshing}
            aria-label="Refresh stats"
            className="filzo-surface-interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-on-surface-variant disabled:opacity-60"
          >
            <RefreshCw className={cn("size-3.5", refreshing && "animate-spin text-primary")} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <ThemeToggler defaultTheme="dark" />

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="filzo-surface-interactive inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-[12px] bg-primary/12 px-3.5 py-2 text-[12.5px] font-medium text-[#7c3aed] ring-1 ring-inset ring-primary/25 dark:text-[#e4cdff]"
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI Grid */}
      {loading || !stats ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-[16px]" />
          ))}
        </div>
      ) : (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          className="grid grid-cols-2 gap-3 lg:grid-cols-3"
        >
          <div className="filzo-panel flex flex-col justify-between rounded-[16px] p-4">
            <div className="flex items-center justify-between text-[12.5px] text-on-surface-subtle">
              <span>Live visitors</span>
              <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
            </div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-foreground">
              <AnimatedNumber value={stats.kpis.liveVisitors} />
            </div>
            <span className="mt-1 font-mono text-[11px] text-on-surface-subtle">
              Last 5 min
            </span>
          </div>

          <div className="filzo-panel flex flex-col justify-between rounded-[16px] p-4">
            <div className="flex items-center justify-between text-[12.5px] text-on-surface-subtle">
              <span>Total visits</span>
              <Users className="size-4 text-primary" />
            </div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-foreground">
              <AnimatedNumber value={stats.kpis.totalVisits} />
            </div>
            <span className="mt-1 font-mono text-[11px] text-on-surface-subtle">
              {stats.kpis.visitsToday} today · {stats.kpis.uniqueToday} unique
            </span>
          </div>

          <div className="filzo-panel flex flex-col justify-between rounded-[16px] p-4">
            <div className="flex items-center justify-between text-[12.5px] text-on-surface-subtle">
              <span>Shared files</span>
              <FolderOpen className="size-4 text-primary" />
            </div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-foreground">
              <AnimatedNumber value={stats.kpis.files} />
            </div>
            <span className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-on-surface-subtle">
              <HardDrive className="size-3" />
              {formatFileSize(stats.kpis.storageBytes)} · {stats.kpis.fileGroups} groups
            </span>
          </div>

          <div className="filzo-panel flex flex-col justify-between rounded-[16px] p-4">
            <div className="flex items-center justify-between text-[12.5px] text-on-surface-subtle">
              <span>Shared texts</span>
              <FileText className="size-4 text-primary" />
            </div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-foreground">
              <AnimatedNumber value={stats.kpis.texts} />
            </div>
            <span className="mt-1 font-mono text-[11px] text-on-surface-subtle">
              Active (30d)
            </span>
          </div>

          <div className="filzo-panel flex flex-col justify-between rounded-[16px] p-4">
            <div className="flex items-center justify-between text-[12.5px] text-on-surface-subtle">
              <span>Private rooms</span>
              <Lock className="size-4 text-primary" />
            </div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-foreground">
              <AnimatedNumber value={stats.kpis.chatRooms + stats.kpis.shareRooms} />
            </div>
            <span className="mt-1 font-mono text-[11px] text-on-surface-subtle">
              {stats.kpis.chatRooms} chat · {stats.kpis.shareRooms} share
            </span>
          </div>

          <div className="filzo-panel flex flex-col justify-between rounded-[16px] p-4">
            <div className="flex items-center justify-between text-[12.5px] text-on-surface-subtle">
              <span>Chat messages</span>
              <MessageCircle className="size-4 text-primary" />
            </div>
            <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-foreground">
              <AnimatedNumber value={stats.kpis.chatMessages} />
            </div>
            <span className="mt-1 font-mono text-[11px] text-on-surface-subtle">
              {stats.kpis.voiceNotes} voice · {stats.kpis.reactions} reactions
            </span>
          </div>
        </motion.section>
      )}

      {/* 7-Day Activity Chart */}
      {stats && (
        <section className="filzo-panel rounded-[16px] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
              <Activity className="size-4 text-primary" />
              <span>Last 7 days</span>
            </div>
            <div className="flex items-center gap-1 rounded-[10px] bg-surface-container p-1">
              {(["visits", "files", "texts", "chats"] as TrendMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTrendMetric(m)}
                  className={cn(
                    "cursor-pointer rounded-[7px] px-2.5 py-1 text-[11.5px] font-medium capitalize transition-colors",
                    trendMetric === m
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid h-[156px] grid-cols-7 items-end gap-2 sm:gap-3">
            {stats.trend.map((d) => {
              const val = d[trendMetric];
              const pct = Math.max(val > 0 ? 8 : 2, Math.round((val / maxTrend) * 100));
              return (
                <div key={d.day} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="font-mono text-[10.5px] text-on-surface-subtle">{val}</span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${pct}%` }}
                    transition={{ duration: 0.35, ease: EASE_OUT }}
                    title={`${d.day}: ${val} ${trendMetric}`}
                    className={cn(
                      "w-full max-w-[44px] rounded-t-[8px]",
                      val > 0 ? "bg-primary" : "bg-surface-container",
                    )}
                  />
                  <span className="text-[11px] text-muted-foreground">{d.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tabbed Inspector */}
      {stats && (
        <section className="filzo-panel overflow-hidden rounded-[16px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-1 rounded-[10px] bg-surface-container p-1">
              {(
                [
                  { id: "rooms", label: "Rooms", count: stats.recent.rooms.length },
                  { id: "files", label: "Files", count: stats.recent.files.length },
                  { id: "texts", label: "Texts", count: stats.recent.texts.length },
                  { id: "chats", label: "Chats", count: stats.recent.chats.length },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "cursor-pointer rounded-[7px] px-2.5 py-1 text-[12px] font-medium transition-colors",
                    tab === t.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label} <span className="ml-0.5 font-mono text-[10.5px] opacity-80">{t.count}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {stats.recent[tab].length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearKind(tab)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-destructive/12 px-2.5 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/20"
                >
                  <Trash2 className="size-3.5" />
                  <span>Delete all {tab}</span>
                </button>
              )}
              {(stats.kpis.files > 0 ||
                stats.kpis.texts > 0 ||
                stats.kpis.chatMessages > 0 ||
                stats.kpis.chatRooms > 0 ||
                stats.kpis.shareRooms > 0) && (
                <button
                  type="button"
                  onClick={() => setConfirmClearKind("all")}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-surface-container px-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                >
                  <span>Clear everything</span>
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-border">
            {tab === "rooms" &&
              (stats.recent.rooms.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-on-surface-subtle">
                  No active private rooms.
                </p>
              ) : (
                stats.recent.rooms.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-foreground">{r.name}</span>
                        <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-[10px] uppercase text-on-surface-subtle">
                          {r.kind}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-on-surface-subtle">
                        {formatRelativeTime(r.createdAt, now)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={loadingRoomId === r.id}
                        onClick={() => handleInspectRoom(r.id)}
                        title="View room contents"
                        aria-label={`View ${r.name}`}
                        className="filzo-surface-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] px-2.5 text-[12px] font-medium text-on-surface-variant"
                      >
                        {loadingRoomId === r.id ? (
                          <Loader2 className="size-3.5 animate-spin text-primary" />
                        ) : (
                          <Eye className="size-3.5 text-primary" />
                        )}
                        <span className="hidden sm:inline">View</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === r.id}
                        onClick={() => handleDeleteItem("room", r.id)}
                        aria-label={`Delete ${r.name}`}
                        className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:bg-destructive/15 hover:text-destructive disabled:opacity-40"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ))}

            {tab === "files" &&
              (stats.recent.files.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-on-surface-subtle">
                  No shared files.
                </p>
              ) : (
                stats.recent.files.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{f.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-on-surface-subtle">
                        {formatFileSize(f.size)} · {f.sameIpOnly ? "Same IP" : "Global"} ·{" "}
                        {formatRelativeTime(f.createdAt, now)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === f.id}
                      onClick={() => handleDeleteItem("file", f.id)}
                      aria-label={`Delete ${f.name}`}
                      className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:bg-destructive/15 hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))
              ))}

            {tab === "texts" &&
              (stats.recent.texts.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-on-surface-subtle">
                  No shared texts.
                </p>
              ) : (
                stats.recent.texts.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-foreground">{t.preview}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-on-surface-subtle">
                        {t.sameIpOnly ? "Same IP" : "Global"} ·{" "}
                        {formatRelativeTime(t.createdAt, now)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === t.id}
                      onClick={() => handleDeleteItem("text", t.id)}
                      aria-label="Delete text"
                      className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:bg-destructive/15 hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))
              ))}

            {tab === "chats" &&
              (stats.recent.chats.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-on-surface-subtle">
                  No active chat messages.
                </p>
              ) : (
                stats.recent.chats.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{c.senderName}</span>
                        <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-[10px] uppercase text-on-surface-subtle">
                          {c.scope}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12.5px] text-on-surface-subtle">
                        {c.preview} · {formatRelativeTime(c.createdAt, now)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === c.id}
                      onClick={() => handleDeleteItem("chat", c.id)}
                      aria-label="Delete message"
                      className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] text-muted-foreground hover:bg-destructive/15 hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))
              ))}
          </div>
        </section>
      )}

      {/* Room Inspector Modal (admin bypass — no password needed) */}
      <AnimatePresence>
        {inspectedRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspectedRoom(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#09080b]/65 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="filzo-panel flex max-h-[82dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-[18px]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Lock className="size-4 shrink-0 text-primary" />
                  <h2 className="truncate text-[15px] font-semibold text-foreground">
                    {inspectedRoom.room.name}
                  </h2>
                  <span className="rounded-full bg-surface-container px-2 py-0.5 font-mono text-[10px] uppercase text-on-surface-subtle">
                    {inspectedRoom.room.kind}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedRoom(null)}
                  aria-label="Close"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-surface-container text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-border">
                {inspectedRoom.room.kind === "chat" ? (
                  inspectedRoom.messages.length === 0 ? (
                    <p className="py-12 text-center text-[13px] text-on-surface-subtle">
                      No messages in this room.
                    </p>
                  ) : (
                    inspectedRoom.messages.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">{m.senderName}</span>
                            <span className="font-mono text-[10.5px] text-on-surface-subtle">
                              {formatRelativeTime(m.createdAt, now)}
                            </span>
                          </div>
                          {m.kind === "voice" && m.audioUrl ? (
                            <audio controls src={m.audioUrl} className="mt-1.5 h-8 w-full max-w-[280px]" />
                          ) : (
                            <p className="mt-0.5 whitespace-pre-wrap break-words text-on-surface-variant">
                              {m.content}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await handleDeleteItem("chat", m.id);
                            setInspectedRoom((prev) =>
                              prev
                                ? { ...prev, messages: prev.messages.filter((x) => x.id !== m.id) }
                                : prev,
                            );
                          }}
                          aria-label="Delete message"
                          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))
                  )
                ) : inspectedRoom.files.length === 0 && inspectedRoom.texts.length === 0 ? (
                  <p className="py-12 text-center text-[13px] text-on-surface-subtle">
                    No files or texts in this room.
                  </p>
                ) : (
                  <>
                    {inspectedRoom.files.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{f.name}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-on-surface-subtle">
                            File · {formatFileSize(f.size)} · {formatRelativeTime(f.createdAt, now)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await handleDeleteItem("file", f.id);
                            setInspectedRoom((prev) =>
                              prev
                                ? { ...prev, files: prev.files.filter((x) => x.id !== f.id) }
                                : prev,
                            );
                          }}
                          aria-label={`Delete ${f.name}`}
                          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                    {inspectedRoom.texts.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="whitespace-pre-wrap break-words text-foreground">
                            {t.content}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-on-surface-subtle">
                            Text · {formatRelativeTime(t.createdAt, now)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await handleDeleteItem("text", t.id);
                            setInspectedRoom((prev) =>
                              prev
                                ? { ...prev, texts: prev.texts.filter((x) => x.id !== t.id) }
                                : prev,
                            );
                          }}
                          aria-label="Delete text"
                          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation Dialog for Bulk Delete */}
      <AnimatePresence>
        {confirmClearKind && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !clearingAll && setConfirmClearKind(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#09080b]/65 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="filzo-panel w-full max-w-[380px] rounded-[16px] p-5"
            >
              <h2 className="text-[16px] font-semibold text-foreground">
                {confirmClearKind === "all"
                  ? "Delete everything?"
                  : `Delete all ${confirmClearKind}?`}
              </h2>
              <p className="mt-1.5 text-[13px] text-on-surface-subtle">
                {confirmClearKind === "all"
                  ? "This permanently removes all rooms, chats, files, and texts (including uploaded blobs)."
                  : `This permanently deletes all ${confirmClearKind} from the database.`}
              </p>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={() => setConfirmClearKind(null)}
                  className="filzo-surface-interactive inline-flex h-9 cursor-pointer items-center justify-center rounded-[10px] px-3.5 text-[12.5px] font-medium text-on-surface-variant"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={() => handleBulkDelete(confirmClearKind)}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-destructive px-3.5 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <Trash2 className="size-3.5" />
                  {clearingAll ? "Deleting…" : "Confirm delete"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
