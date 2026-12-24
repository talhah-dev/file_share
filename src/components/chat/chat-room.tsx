"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMotionValue } from "motion/react";
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CornerUpLeft,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Send,
  Shield,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageGroup,
  MessageHeader,
  MessageMarker,
  MessageScroller,
} from "@/components/agents/message";
import { VoiceNote } from "@/components/agents/voice-note";
import type { PrivateRoomSummary } from "@/components/chat/private-room-modal";
import { RoomPicker } from "@/components/chat/room-picker";
import { VoiceNotePlayer } from "@/components/chat/voice-note-player";
import { OfflineBanner } from "@/components/filzo/offline-banner";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggler } from "@/components/ui/theme-toggler";
import {
  DEFAULT_NEARBY_RADIUS,
  formatDistance,
  formatRadiusLabel,
  NEARBY_RADII,
  type ChatScope,
  type GeoCoords,
} from "@/lib/geo";
import {
  CHAT_REACTION_EMOJIS,
  type ChatReactionEmoji,
  type ChatReactionSummary,
} from "@/lib/chat-reactions";
import { markChatSeen } from "@/hooks/use-chat-unread";
import { cn } from "@/lib/utils";

const SENDER_ID_KEY = "filzo.chat.senderId";
const SENDER_NAME_KEY = "filzo.chat.senderName";

export interface ChatMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  kind: "text" | "voice";
  content: string;
  audioUrl: string | null;
  audioDurationMs: number | null;
  scope: ChatScope;
  distanceM: number | null;
  replyToId?: string | null;
  replyToSender?: string | null;
  replyToPreview?: string | null;
  reactions?: ChatReactionSummary[];
  readByOthers?: boolean;
  createdAt: number;
  expiresAt: number;
}

interface TypingUser {
  senderId: string;
  senderName: string;
}

interface ChatListResponse {
  ok: true;
  scope: ChatScope;
  items: ChatMessageItem[];
  typing?: TypingUser[];
  onlineCount?: number;
  viewerId?: string;
  serverTime: number;
}

function getRoomMeta(
  scope: ChatScope,
  radius: number,
  privateRoomName?: string | null,
) {
  if (scope === "private") {
    return {
      label: privateRoomName || "Private Room",
      icon: Lock,
      empty: "No messages in this private room yet.",
    };
  }
  if (scope === "same-ip") {
    return { label: "Same IP", icon: Shield, empty: "No messages on this Wi-Fi yet." };
  }
  if (scope === "nearby") {
    const r = formatRadiusLabel(radius);
    return {
      label: `Nearby · ${r}`,
      icon: MapPin,
      empty: `No messages within ${r} yet.`,
    };
  }
  return { label: "Global", icon: Globe, empty: "No messages yet." };
}

function getOrCreateIdentity(): { senderId: string; senderName: string } {
  let senderId = "";
  let senderName = "";
  try {
    senderId = localStorage.getItem(SENDER_ID_KEY) ?? "";
    senderName = localStorage.getItem(SENDER_NAME_KEY) ?? "";
  } catch {
    // Ignore storage access errors
  }

  if (!senderId) {
    senderId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `guest-${Math.random().toString(36).slice(2, 12)}`;
    try {
      localStorage.setItem(SENDER_ID_KEY, senderId);
    } catch {
      // Ignore storage access errors
    }
  }

  if (!senderName) {
    const suffix =
      senderId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "001";
    senderName = `Guest-${suffix}`;
    try {
      localStorage.setItem(SENDER_NAME_KEY, senderName);
    } catch {
      // Ignore storage access errors
    }
  }

  return { senderId, senderName };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/[\s-_]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return (name.trim().slice(0, 2) || "G").toUpperCase();
}

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDayLabel(timestamp: number): string {
  const d = new Date(timestamp);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function requestCurrentCoords(): Promise<GeoCoords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location is not supported by this browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              "Location permission denied. Allow location access or join Same IP / Global.",
            ),
          );
        } else {
          reject(
            new Error("Could not determine your location. Please try again."),
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

async function fetchChatMessages(
  scope: ChatScope,
  radius: number,
  coords: GeoCoords | null,
  senderId?: string | null,
  roomId?: string | null,
): Promise<ChatListResponse> {
  const sp = new URLSearchParams({ scope, limit: "150" });
  if (senderId) sp.set("senderId", senderId);
  if (scope === "private" && roomId) {
    sp.set("roomId", roomId);
  }
  if (scope === "nearby" && coords) {
    sp.set("lat", String(coords.latitude));
    sp.set("lng", String(coords.longitude));
    sp.set("radius", String(radius));
  }
  const res = await fetch(`/api/chat?${sp.toString()}`);
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || "Failed to load messages");
  return data as ChatListResponse;
}

function ChatLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-4 py-6">
      <div className="flex items-end gap-2">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="h-12 w-48 rounded-2xl" />
      </div>
      <div className="flex items-end justify-end gap-2">
        <Skeleton className="h-10 w-40 rounded-2xl" />
        <Skeleton className="size-7 rounded-full" />
      </div>
      <div className="flex items-end gap-2">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="h-14 w-56 rounded-2xl" />
      </div>
    </div>
  );
}

export function ChatRoom() {
  const queryClient = useQueryClient();

  const [identity, setIdentity] = useState<{ senderId: string; senderName: string } | null>(null);
  const [activeRoom, setActiveRoom] = useState<ChatScope | null>(null);
  const [activePrivateRoom, setActivePrivateRoom] = useState<PrivateRoomSummary | null>(null);
  const [radius, setRadius] = useState(DEFAULT_NEARBY_RADIUS);
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [draft, setDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessageItem | null>(null);
  const [openReactionId, setOpenReactionId] = useState<string | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastNotifiedMsgIdRef = useRef<string | null>(null);
  const [freshIds, setFreshIds] = useState<Set<string>>(() => new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());

  const lastTypingPingRef = useRef(0);
  const typingStopTimerRef = useRef<number | null>(null);

  // Audio recording refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const shouldSendOnStopRef = useRef(false);
  const pendingDurationRef = useRef(0);
  const micLevel = useMotionValue(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const next = getOrCreateIdentity();
      setIdentity(next);
      setNameDraft(next.senderName);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const chatQueryKey = useMemo(
    () =>
      [
        "filzo",
        "chat",
        activeRoom ?? "none",
        activeRoom === "nearby" ? radius : 0,
        activeRoom === "private" ? (activePrivateRoom?.id ?? "") : "",
      ] as const,
    [activeRoom, radius, activePrivateRoom?.id],
  );

  const canQuery = Boolean(
    activeRoom &&
      (activeRoom !== "nearby" || coords !== null) &&
      (activeRoom !== "private" || activePrivateRoom !== null),
  );

  // Poll every 2 seconds while inside an active room (Option 1 — Vercel-friendly).
  const chatQuery = useQuery({
    queryKey: chatQueryKey,
    queryFn: () =>
      fetchChatMessages(
        activeRoom!,
        radius,
        coords,
        identity?.senderId,
        activePrivateRoom?.id,
      ),
    enabled: canQuery,
    staleTime: 0,
    refetchInterval: 2000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const pingTyping = useCallback(
    (isTyping: boolean) => {
      if (!identity || !activeRoom) return;
      const now = Date.now();
      if (isTyping && now - lastTypingPingRef.current < 1800) return;
      lastTypingPingRef.current = now;
      fetch("/api/chat/typing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: identity.senderId,
          senderName: identity.senderName,
          scope: activeRoom,
          roomId: activeRoom === "private" ? activePrivateRoom?.id ?? null : null,
          isTyping,
        }),
      }).catch(() => {});
    },
    [identity, activeRoom, activePrivateRoom?.id],
  );

  const handleSelectRoom = useCallback(
    async (scope: ChatScope) => {
      setErrorMsg(null);
      setLocationError(null);

      if (scope !== "nearby") {
        setActiveRoom(scope);
        return;
      }

      if (coords) {
        setActiveRoom("nearby");
        return;
      }

      setLocating(true);
      try {
        const nextCoords = await requestCurrentCoords();
        setCoords(nextCoords);
        setActiveRoom("nearby");
      } catch (err) {
        setLocationError(
          err instanceof Error ? err.message : "Could not get location.",
        );
      } finally {
        setLocating(false);
      }
    },
    [coords],
  );

  const markFresh = useCallback((id: string) => {
    setFreshIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const appendMessageToCache = useCallback(
    (created: ChatMessageItem) => {
      markFresh(created.id);
      queryClient.setQueryData<ChatListResponse>(chatQueryKey, (old) => {
        if (!old) {
          return {
            ok: true,
            scope: created.scope,
            items: [created],
            serverTime: created.createdAt,
          };
        }
        if (old.items.some((m) => m.id === created.id)) return old;
        return { ...old, items: [...old.items, created] };
      });
    },
    [chatQueryKey, markFresh, queryClient],
  );

  const sendTextMutation = useMutation({
    mutationFn: async (input: { content: string; reply: ChatMessageItem | null }) => {
      if (!identity || !activeRoom) throw new Error("Select a room first");
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: identity.senderId,
          senderName: identity.senderName,
          content: input.content,
          scope: activeRoom,
          ...(activeRoom === "private" && activePrivateRoom
            ? { roomId: activePrivateRoom.id }
            : {}),
          ...(activeRoom === "nearby" && coords
            ? { latitude: coords.latitude, longitude: coords.longitude }
            : {}),
          ...(input.reply
            ? {
                replyToId: input.reply.id,
                replyToSender: input.reply.senderName,
                replyToPreview:
                  input.reply.kind === "voice"
                    ? "Voice note"
                    : input.reply.content.slice(0, 120),
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to send");
      return data.item as ChatMessageItem;
    },
    onSuccess: (created) => {
      setErrorMsg(null);
      appendMessageToCache(created);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send message");
    },
  });

  const sendVoiceMutation = useMutation({
    mutationFn: async (input: { blob: Blob; durationMs: number }) => {
      if (!identity || !activeRoom) throw new Error("Select a room first");
      const ext = input.blob.type.includes("mp4")
        ? "m4a"
        : input.blob.type.includes("ogg")
          ? "ogg"
          : "webm";
      const file = new File([input.blob], `voice-${Date.now()}.${ext}`, {
        type: input.blob.type || "audio/webm",
      });
      const formData = new FormData();
      formData.append("audio", file);
      formData.append("senderId", identity.senderId);
      formData.append("senderName", identity.senderName);
      formData.append("scope", activeRoom);
      formData.append("durationMs", String(Math.round(input.durationMs)));
      if (activeRoom === "private" && activePrivateRoom) {
        formData.append("roomId", activePrivateRoom.id);
      }
      if (activeRoom === "nearby" && coords) {
        formData.append("latitude", String(coords.latitude));
        formData.append("longitude", String(coords.longitude));
      }

      const res = await fetch("/api/chat", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to send voice note");
      }
      return data.item as ChatMessageItem;
    },
    onSuccess: (created) => {
      setErrorMsg(null);
      appendMessageToCache(created);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload voice note");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!identity) throw new Error("Missing identity");
      const res = await fetch(`/api/chat/${id}`, {
        method: "DELETE",
        headers: { "x-sender-id": identity.senderId },
      });
      if (!res.ok) throw new Error("Failed to delete");
      return id;
    },
    onMutate: (id) => {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    },
    onSuccess: (deletedId) => {
      queryClient.setQueryData<ChatListResponse>(chatQueryKey, (old) => {
        if (!old) return old;
        return { ...old, items: old.items.filter((m) => m.id !== deletedId) };
      });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete message");
    },
    onSettled: (_data, _error, id) => {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
  });

  const stopAudioCapture = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    micLevel.set(0);
  }, [micLevel]);

  const handleRecordStart = useCallback(async () => {
    setErrorMsg(null);
    chunksRef.current = [];
    shouldSendOnStopRef.current = false;

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Microphone not supported in this browser");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) chunksRef.current.push(evt.data);
      };

      recorder.onstop = () => {
        const shouldSend = shouldSendOnStopRef.current;
        const durationMs = pendingDurationRef.current;
        const recorded = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        chunksRef.current = [];
        stopAudioCapture();

        if (shouldSend && recorded.size > 0) {
          sendVoiceMutation.mutate({ blob: recorded, durationMs });
        }
      };

      recorder.start();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          micLevel.set(Math.min(1, rms * 4.2));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }
    } catch {
      setErrorMsg("Microphone permission denied");
      stopAudioCapture();
    }
  }, [micLevel, sendVoiceMutation, stopAudioCapture]);

  const handleVoiceDiscard = useCallback(() => {
    shouldSendOnStopRef.current = false;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    else stopAudioCapture();
  }, [stopAudioCapture]);

  const handleVoiceSend = useCallback(
    (durationMs: number) => {
      shouldSendOnStopRef.current = true;
      pendingDurationRef.current = durationMs;
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
      else stopAudioCapture();
    },
    [stopAudioCapture],
  );

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
      shouldSendOnStopRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      stopAudioCapture();
    };
  }, [stopAudioCapture]);

  const handleSendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || sendTextMutation.isPending || !identity || !activeRoom) return;
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    const reply = replyingTo;
    setDraft("");
    setReplyingTo(null);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    sendTextMutation.mutate({ content, reply });
  };

  const saveNickname = () => {
    const cleaned = nameDraft.trim().slice(0, 32);
    if (!cleaned || !identity) {
      setEditingName(false);
      return;
    }
    const next = { ...identity, senderName: cleaned };
    setIdentity(next);
    try {
      localStorage.setItem(SENDER_NAME_KEY, cleaned);
    } catch {
      // Ignore storage errors
    }
    setEditingName(false);
  };

  const messages = useMemo(() => chatQuery.data?.items ?? [], [chatQuery.data]);
  const typingUsers = useMemo(() => chatQuery.data?.typing ?? [], [chatQuery.data]);
  const onlineCount = chatQuery.data?.onlineCount ?? 1;
  const effectiveSenderId = chatQuery.data?.viewerId ?? identity?.senderId ?? "";

  // Optional opt-in browser notification when a new message arrives while tab is hidden
  useEffect(() => {
    if (!notifyEnabled || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (!latest) return;
    if (lastNotifiedMsgIdRef.current === null) {
      lastNotifiedMsgIdRef.current = latest.id;
      return;
    }
    if (latest.id === lastNotifiedMsgIdRef.current) return;
    lastNotifiedMsgIdRef.current = latest.id;

    if (
      latest.senderId !== effectiveSenderId &&
      typeof document !== "undefined" &&
      document.visibilityState === "hidden" &&
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification(latest.senderName || "Filzo Chat", {
          body: latest.kind === "voice" ? "Sent a voice note" : latest.content.slice(0, 120),
          icon: "/icon.svg",
        });
      } catch {
        // Ignore notification errors on unsupported mobile browsers
      }
    }
  }, [notifyEnabled, messages, effectiveSenderId]);

  const toggleNotifications = async () => {
    if (notifyEnabled) {
      setNotifyEnabled(false);
      return;
    }
    if (typeof Notification === "undefined") {
      setErrorMsg("Browser notifications are not supported on this device.");
      return;
    }
    try {
      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (perm === "granted") {
        setNotifyEnabled(true);
        if (messages.length > 0) {
          lastNotifiedMsgIdRef.current = messages[messages.length - 1].id;
        }
      } else {
        setErrorMsg("Notifications blocked in browser settings.");
      }
    } catch {
      setErrorMsg("Could not enable notifications.");
    }
  };

  // Keep local unread tracker synced while inside /chat so the blinking dot stays cleared
  useEffect(() => {
    if (!chatQuery.data) return;
    markChatSeen(chatQuery.data.serverTime || Date.now());
  }, [chatQuery.data]);

  const reactMutation = useMutation({
    mutationFn: async (input: { messageId: string; emoji: ChatReactionEmoji }) => {
      if (!identity) throw new Error("Missing identity");
      const res = await fetch(`/api/chat/${input.messageId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: identity.senderId,
          emoji: input.emoji,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to react");
      return data as { ok: true; messageId: string; reactions: ChatReactionSummary[] };
    },
    onSuccess: (data) => {
      queryClient.setQueryData<ChatListResponse>(chatQueryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((m) =>
            m.id === data.messageId ? { ...m, reactions: data.reactions } : m,
          ),
        };
      });
    },
  });

  // Show the 3-mode room picker when first entering /chat
  if (!activeRoom) {
    return (
      <>
        <OfflineBanner />
        <RoomPicker
          selectedRadius={radius}
          onRadiusChange={setRadius}
          locating={locating}
          locationError={locationError}
          onSelectRoom={handleSelectRoom}
          onEnterPrivateRoom={(room) => {
            setErrorMsg(null);
            setLocationError(null);
            setActivePrivateRoom(room);
            setActiveRoom("private");
          }}
        />
      </>
    );
  }

  const roomMeta = getRoomMeta(activeRoom, radius, activePrivateRoom?.name);
  const RoomIcon = roomMeta.icon;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-3xl flex-col px-3 py-3 sm:px-5 sm:py-4">
      <OfflineBanner />
      {/* Top header */}
      <header className="filzo-panel flex shrink-0 flex-col gap-2 rounded-[16px] px-3 py-2.5 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveRoom(null);
                setActivePrivateRoom(null);
              }}
              aria-label="Change chat room"
              title="Change room"
              className="filzo-surface-interactive inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant"
            >
              <ArrowLeft className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveRoom(null)}
              title="Switch room"
              className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
            >
              <RoomIcon className="size-4 shrink-0 text-primary" />
              <span className="truncate text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                {roomMeta.label}
              </span>
              <span
                title={`${onlineCount} online in this room`}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-container px-2 py-0.5 font-mono text-[10.5px] font-medium text-on-surface-variant ring-1 ring-inset ring-border"
              >
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {onlineCount} online
              </span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {identity &&
              (editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveNickname();
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    autoFocus
                    value={nameDraft}
                    maxLength={32}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={saveNickname}
                    aria-label="Your display name"
                    className="h-8 w-28 rounded-full bg-surface-container px-3 text-[12px] font-medium text-foreground ring-1 ring-inset ring-primary/40 outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save name"
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground"
                  >
                    <Check className="size-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(identity.senderName);
                    setEditingName(true);
                  }}
                  title="Change your name"
                  className="filzo-surface-interactive inline-flex h-8 max-w-[130px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-on-surface-variant"
                >
                  <span className="truncate">{identity.senderName}</span>
                  <Pencil className="size-3 shrink-0 text-muted-foreground" />
                </button>
              ))}

            <button
              type="button"
              onClick={toggleNotifications}
              aria-label={notifyEnabled ? "Disable notifications" : "Enable notifications"}
              title={notifyEnabled ? "Notifications on" : "Enable notifications"}
              className={cn(
                "filzo-surface-interactive inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full",
                notifyEnabled ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {notifyEnabled ? <Bell className="size-4" /> : <BellOff className="size-4" />}
            </button>

            <ThemeToggler defaultTheme="dark" />
          </div>
        </div>

        {/* Inline radius selector when inside Nearby room */}
        {activeRoom === "nearby" && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
            <span className="mr-1 text-[11px] font-medium text-on-surface-subtle">
              Range:
            </span>
            {NEARBY_RADII.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRadius(r.value)}
                className={cn(
                  "h-6 cursor-pointer rounded-full px-2 font-mono text-[10.5px] font-medium transition-colors",
                  radius === r.value
                    ? "bg-primary/18 text-[#7c3aed] ring-1 ring-inset ring-primary/35 dark:text-[#e4cdff]"
                    : "bg-surface-container text-muted-foreground hover:text-foreground",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Scrollable conversation panel */}
      <div className="filzo-panel mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[16px]">
        {chatQuery.isLoading ? (
          <ChatLoadingSkeleton />
        ) : messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-[14.5px] font-medium text-foreground">{roomMeta.empty}</p>
            <p className="text-[13px] text-on-surface-subtle">Say hi to start the chat.</p>
          </div>
        ) : (
          <MessageScroller
            followOutput
            smooth
            viewportClassName="px-3.5 py-4 sm:px-5"
            contentClassName="min-h-full flex flex-col justify-end"
          >
            <MessageGroup spacing="compact">
              {messages.map((msg, i) => {
                const isMine = Boolean(effectiveSenderId && msg.senderId === effectiveSenderId);
                const isDeleting = deletingIds.has(msg.id);
                const prev = messages[i - 1];
                const next = messages[i + 1];
                const dayLabel = formatDayLabel(msg.createdAt);
                const prevDayLabel = prev ? formatDayLabel(prev.createdAt) : null;
                const showDayMarker = dayLabel !== prevDayLabel;
                const sameAsPrev =
                  !showDayMarker && prev && prev.senderId === msg.senderId;
                const sameAsNext =
                  next &&
                  next.senderId === msg.senderId &&
                  formatDayLabel(next.createdAt) === dayLabel;

                return (
                  <React.Fragment key={msg.id}>
                    {showDayMarker && <MessageMarker>{dayLabel}</MessageMarker>}

                    <Message
                      from={isMine ? "user" : "assistant"}
                      animateIn={freshIds.has(msg.id)}
                      className={cn(
                        !sameAsPrev && i > 0 && "mt-2.5",
                        isDeleting && "pointer-events-none opacity-45 transition-opacity duration-150",
                      )}
                    >
                      <MessageAvatar
                        placeholder={Boolean(sameAsNext)}
                        className={cn(
                          isMine &&
                            "bg-primary/20 text-[#7c3aed] ring-primary/30 dark:text-[#e4cdff]",
                        )}
                      >
                        {getInitials(isMine ? identity?.senderName ?? "You" : msg.senderName)}
                      </MessageAvatar>

                      <MessageContent>
                        {!sameAsPrev && (
                          <MessageHeader>
                            <span className="font-medium text-on-surface-variant">
                              {isMine ? "You" : msg.senderName}
                            </span>
                            {!isMine && activeRoom === "nearby" && msg.distanceM !== null && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[10.5px]">
                                  {formatDistance(msg.distanceM)}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{formatClock(msg.createdAt)}</span>
                            {isMine && (
                              <span
                                title={msg.readByOthers ? "Read" : "Sent"}
                                aria-label={msg.readByOthers ? "Read" : "Sent"}
                                className="inline-flex items-center"
                              >
                                {msg.readByOthers ? (
                                  <CheckCheck className="size-3.5 text-primary" />
                                ) : (
                                  <Check className="size-3.5 text-on-surface-subtle" />
                                )}
                              </span>
                            )}
                          </MessageHeader>
                        )}

                        <div
                          className={cn(
                            "relative flex w-full items-center gap-1.5",
                            isMine ? "justify-end" : "justify-start",
                          )}
                        >
                          {isMine && (
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenReactionId((curr) => (curr === msg.id ? null : msg.id))
                                }
                                aria-label="React to message"
                                title="React"
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground opacity-60 transition-opacity hover:bg-white/[0.08] hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100"
                              >
                                <SmilePlus className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingTo(msg);
                                  textareaRef.current?.focus();
                                }}
                                aria-label="Reply to message"
                                title="Reply"
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground opacity-60 transition-opacity hover:bg-white/[0.08] hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100"
                              >
                                <CornerUpLeft className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => deleteMutation.mutate(msg.id)}
                                aria-label={isDeleting ? "Deleting message" : "Delete message"}
                                title={isDeleting ? "Deleting…" : "Delete"}
                                className={cn(
                                  "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-opacity focus-visible:opacity-100",
                                  isDeleting
                                    ? "cursor-not-allowed opacity-100"
                                    : "cursor-pointer opacity-60 hover:bg-destructive/15 hover:text-destructive sm:opacity-0 sm:group-hover/message:opacity-100",
                                )}
                              >
                                {isDeleting ? (
                                  <Loader2 className="size-3.5 animate-spin text-destructive" />
                                ) : (
                                  <Trash2 className="size-3.5" />
                                )}
                              </button>
                            </div>
                          )}

                          <MessageBubble
                            variant={isMine ? "solid" : "soft"}
                            align={isMine ? "end" : "start"}
                            animateIn={freshIds.has(msg.id)}
                          >
                            <MessageBubbleContent
                              className={cn(msg.kind === "voice" && "px-2.5 py-2")}
                            >
                              {msg.replyToPreview && (
                                <div
                                  className={cn(
                                    "mb-1.5 rounded-lg border-l-2 px-2 py-1 text-[11.5px] leading-snug",
                                    isMine
                                      ? "border-white/60 bg-white/15 text-white/90"
                                      : "border-primary bg-primary/10 text-muted-foreground",
                                  )}
                                >
                                  <p className="font-semibold">
                                    {msg.replyToSender || "Message"}
                                  </p>
                                  <p className="line-clamp-2 opacity-85">
                                    {msg.replyToPreview}
                                  </p>
                                </div>
                              )}
                              {msg.kind === "voice" && msg.audioUrl ? (
                                <VoiceNotePlayer
                                  src={msg.audioUrl}
                                  seed={msg.id}
                                  durationMs={msg.audioDurationMs}
                                  inverted={isMine}
                                />
                              ) : (
                                <span className="whitespace-pre-wrap">{msg.content}</span>
                              )}
                            </MessageBubbleContent>
                          </MessageBubble>

                          {!isMine && (
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingTo(msg);
                                  textareaRef.current?.focus();
                                }}
                                aria-label="Reply to message"
                                title="Reply"
                                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground opacity-60 transition-opacity hover:bg-white/[0.08] hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100"
                              >
                                <CornerUpLeft className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenReactionId((curr) => (curr === msg.id ? null : msg.id))
                                }
                                aria-label="React to message"
                                title="React"
                                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground opacity-60 transition-opacity hover:bg-white/[0.08] hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100"
                              >
                                <SmilePlus className="size-3.5" />
                              </button>
                            </div>
                          )}

                          {openReactionId === msg.id && (
                            <div
                              className={cn(
                                "filzo-panel absolute -top-10 z-30 flex items-center gap-0.5 rounded-full px-1.5 py-1",
                                isMine ? "right-0" : "left-0",
                              )}
                            >
                              {CHAT_REACTION_EMOJIS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => {
                                    setOpenReactionId(null);
                                    reactMutation.mutate({ messageId: msg.id, emoji });
                                  }}
                                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-[15px] transition-transform hover:scale-115 hover:bg-white/[0.08]"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {msg.reactions && msg.reactions.length > 0 && (
                          <div
                            className={cn(
                              "mt-1 flex flex-wrap gap-1",
                              isMine ? "justify-end" : "justify-start",
                            )}
                          >
                            {msg.reactions.map((rx) => (
                              <button
                                key={rx.emoji}
                                type="button"
                                onClick={() =>
                                  reactMutation.mutate({
                                    messageId: msg.id,
                                    emoji: rx.emoji as ChatReactionEmoji,
                                  })
                                }
                                className={cn(
                                  "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11.5px] font-medium transition-colors",
                                  rx.reactedByMe
                                    ? "bg-primary/20 text-[#7c3aed] ring-1 ring-inset ring-primary/40 dark:text-[#e4cdff]"
                                    : "bg-surface-container text-on-surface-variant ring-1 ring-inset ring-border hover:bg-surface-container-hover",
                                )}
                              >
                                <span>{rx.emoji}</span>
                                <span className="font-mono text-[10.5px]">{rx.count}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </MessageContent>
                    </Message>
                  </React.Fragment>
                );
              })}
            </MessageGroup>
          </MessageScroller>
        )}

        {typingUsers.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 border-t border-border px-4 py-1.5 text-[12px] text-on-surface-subtle"
          >
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
              <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:120ms]" />
              <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:240ms]" />
            </span>
            <span>
              {typingUsers.length === 1
                ? `${typingUsers[0].senderName} is typing…`
                : `${typingUsers.map((t) => t.senderName).slice(0, 2).join(", ")} are typing…`}
            </span>
          </div>
        )}

        {replyingTo && (
          <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-container/60 px-3.5 py-2">
            <div className="min-w-0 border-l-2 border-primary pl-2.5">
              <p className="text-[11.5px] font-semibold text-primary">
                Replying to{" "}
                {identity && replyingTo.senderId === identity.senderId
                  ? "yourself"
                  : replyingTo.senderName}
              </p>
              <p className="truncate text-[12px] text-muted-foreground">
                {replyingTo.kind === "voice" ? "Voice note" : replyingTo.content}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancel reply"
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/[0.08] hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {errorMsg && (
          <p className="border-t border-border bg-destructive/10 px-4 py-1.5 text-[12px] text-destructive">
            {errorMsg}
          </p>
        )}

        {/* Composer bar with VoiceNote morphing cleanly across it when recording + iPhone safe-area padding */}
        <form
          onSubmit={handleSendText}
          className="relative flex items-end gap-2 border-t border-border px-2.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3"
        >
          {!isRecordingVoice && (
            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => {
                const next = e.target.value;
                setDraft(next);
                e.target.style.height = "auto";
                e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;

                if (next.trim().length > 0) {
                  pingTyping(true);
                  if (typingStopTimerRef.current) {
                    window.clearTimeout(typingStopTimerRef.current);
                  }
                  typingStopTimerRef.current = window.setTimeout(() => {
                    pingTyping(false);
                  }, 2500);
                } else {
                  pingTyping(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendText();
                }
              }}
              placeholder="Write a message…"
              aria-label="Write a message"
              className="max-h-[120px] min-h-10 flex-1 resize-none rounded-[20px] bg-surface-container px-4 py-2 text-[14.5px] leading-[1.45] text-foreground placeholder:text-on-surface-subtle ring-1 ring-inset ring-border outline-none focus:ring-primary/40"
            />
          )}

          <VoiceNote
            level={micLevel}
            onRecordingChange={setIsRecordingVoice}
            onRecordStart={handleRecordStart}
            onDiscard={handleVoiceDiscard}
            onSend={handleVoiceSend}
            disabled={!identity || sendVoiceMutation.isPending}
          />

          {!isRecordingVoice && (
            <button
              type="submit"
              disabled={!draft.trim() || sendTextMutation.isPending || !identity}
              aria-label="Send message"
              title="Send"
              className="filzo-btn-primary grid size-10 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"
            >
              <Send className="size-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
