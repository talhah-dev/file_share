import type { ChatScope } from "@/lib/geo";

interface TypingEntry {
  senderId: string;
  senderName: string;
  expiresAt: number;
}

const TYPING_TTL_MS = 3500;
const PRESENCE_TTL_MS = 10_000;

const typingRooms = new Map<string, Map<string, TypingEntry>>();
const presenceRooms = new Map<string, Map<string, number>>();

export function getChatRoomKey(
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
  const key = getChatRoomKey(params.scope, params.clientIp, params.roomId);
  let room = typingRooms.get(key);

  if (!params.isTyping) {
    room?.delete(params.senderId);
    if (room && room.size === 0) typingRooms.delete(key);
    return;
  }

  if (!room) {
    room = new Map();
    typingRooms.set(key, room);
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
  const key = getChatRoomKey(params.scope, params.clientIp, params.roomId);
  const room = typingRooms.get(key);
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

  if (room.size === 0) typingRooms.delete(key);
  return active;
}

export function recordPresence(params: {
  scope: ChatScope;
  clientIp: string;
  roomId?: string | null;
  senderId?: string | null;
}): number {
  const key = getChatRoomKey(params.scope, params.clientIp, params.roomId);
  const now = Date.now();
  let room = presenceRooms.get(key);
  if (!room) {
    room = new Map();
    presenceRooms.set(key, room);
  }

  const memberId = params.senderId?.trim() || `anon:${params.clientIp}`;
  room.set(memberId, now + PRESENCE_TTL_MS);

  for (const [id, expiresAt] of room.entries()) {
    if (expiresAt <= now) room.delete(id);
  }

  return Math.max(1, room.size);
}
