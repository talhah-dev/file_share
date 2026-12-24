import type { ChatScope } from "@/lib/geo";

interface TypingEntry {
  senderId: string;
  senderName: string;
  expiresAt: number;
}

const TYPING_TTL_MS = 3500;
const rooms = new Map<string, Map<string, TypingEntry>>();

function getRoomKey(
  scope: ChatScope,
  clientIp: string,
  roomId?: string | null,
): string {
  if (scope === "private" && roomId) return `private:${roomId}`;
  if (scope === "same-ip") return `same-ip:${clientIp}`;
  return scope;
}

export function setTypingStatus(params: {
  scope: ChatScope;
  clientIp: string;
  roomId?: string | null;
  senderId: string;
  senderName: string;
  isTyping: boolean;
}): void {
  const key = getRoomKey(params.scope, params.clientIp, params.roomId);
  let room = rooms.get(key);

  if (!params.isTyping) {
    room?.delete(params.senderId);
    if (room && room.size === 0) rooms.delete(key);
    return;
  }

  if (!room) {
    room = new Map();
    rooms.set(key, room);
  }

  room.set(params.senderId, {
    senderId: params.senderId,
    senderName: params.senderName.slice(0, 32) || "Guest",
    expiresAt: Date.now() + TYPING_TTL_MS,
  });
}

export function getActiveTypers(params: {
  scope: ChatScope;
  clientIp: string;
  roomId?: string | null;
  excludeSenderId?: string | null;
}): { senderId: string; senderName: string }[] {
  const key = getRoomKey(params.scope, params.clientIp, params.roomId);
  const room = rooms.get(key);
  if (!room) return [];

  const now = Date.now();
  const active: { senderId: string; senderName: string }[] = [];

  for (const [id, entry] of room.entries()) {
    if (entry.expiresAt <= now) {
      room.delete(id);
      continue;
    }
    if (params.excludeSenderId && id === params.excludeSenderId) continue;
    active.push({ senderId: entry.senderId, senderName: entry.senderName });
  }

  if (room.size === 0) rooms.delete(key);
  return active;
}
