"use client";

import { useCallback, useEffect, useState } from "react";

const LAST_SEEN_KEY = "filzo.chat.lastSeenAt";
const SENDER_ID_KEY = "filzo.chat.senderId";

export function markChatSeen(timestamp = Date.now()) {
  try {
    localStorage.setItem(LAST_SEEN_KEY, String(timestamp));
  } catch {
    // Ignore storage errors
  }
}

export function useChatUnreadCount(): {
  unreadCount: number;
  clearUnread: () => void;
} {
  const [unreadCount, setUnreadCount] = useState(0);

  const checkUnread = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }

    let lastSeen = 0;
    let senderId = "";
    try {
      lastSeen = Number(localStorage.getItem(LAST_SEEN_KEY) ?? 0);
      senderId = localStorage.getItem(SENDER_ID_KEY) ?? "";
    } catch {
      return;
    }

    // First-time visitor: initialize lastSeen to now so they don't see old backlog as unread.
    if (!Number.isFinite(lastSeen) || lastSeen <= 0) {
      markChatSeen(Date.now());
      return;
    }

    try {
      const sp = new URLSearchParams({ after: String(lastSeen) });
      if (senderId) sp.set("senderId", senderId);
      const res = await fetch(`/api/chat/unread?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok) {
        setUnreadCount(Number(data.count) || 0);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      checkUnread();
    }, 600);
    const interval = window.setInterval(checkUnread, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkUnread();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [checkUnread]);

  const clearUnread = useCallback(() => {
    markChatSeen(Date.now());
    setUnreadCount(0);
  }, []);

  return { unreadCount, clearUnread };
}
