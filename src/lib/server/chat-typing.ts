import type { ChatScope } from "@/lib/geo";
import { isRedisConfigured, redisCommand } from "@/lib/server/redis";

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
    if (isRedisConfigured()) {
      redisCommand(["HDEL", `typing:${key}`, params.senderId]).catch(() => {});
    }
    return;
  }

  if (!room) {
    room = new Map();
    typingRooms.set(key, room);
  }

  const entry: TypingEntry = {
    senderId: params.senderId,
    senderName: params.senderName.slice(0, 32) || "Guest",
    expiresAt: Date.now() + TYPING_TTL_MS,
  };
  room.set(params.senderId, entry);

  if (isRedisConfigured()) {
    redisCommand(["HSET", `typing:${key}`, params.senderId, JSON.stringify(entry)]).catch(() => {});
    redisCommand(["EXPIRE", `typing:${key}`, 30]).catch(() => {});
  }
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

export async function getActiveTypersAsync(params: {
  scope: ChatScope;
  clientIp: string;
  roomId?: string | null;
  excludeSenderId?: string | null;
}): Promise<{ senderId: string; senderName: string }[]> {
  if (!isRedisConfigured()) {
    return getActiveTypers(params);
  }

  const key = getChatRoomKey(params.scope, params.clientIp, params.roomId);
  const raw = await redisCommand<string[]>(["HGETALL", `typing:${key}`]);
  if (!raw || !Array.isArray(raw)) {
    return getActiveTypers(params);
  }

  const now = Date.now();
  const active: { senderId: string; senderName: string }[] = [];
  for (let i = 0; i < raw.length; i += 2) {
    const id = raw[i];
    const json = raw[i + 1];
    try {
      const entry = JSON.parse(json) as TypingEntry;
      if (entry.expiresAt <= now) {
        redisCommand(["HDEL", `typing:${key}`, id]).catch(() => {});
        continue;
      }
      if (params.excludeSenderId && id === params.excludeSenderId) continue;
      active.push({ senderId: entry.senderId, senderName: entry.senderName });
    } catch {
      // Skip malformed entry
    }
  }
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

export async function recordPresenceAsync(params: {
  scope: ChatScope;
  clientIp: string;
  roomId?: string | null;
  senderId?: string | null;
}): Promise<number> {
  if (!isRedisConfigured()) {
    return recordPresence(params);
  }

  const key = getChatRoomKey(params.scope, params.clientIp, params.roomId);
  const memberId = params.senderId?.trim() || `anon:${params.clientIp}`;
  const now = Date.now();
  const rKey = `presence:${key}`;

  await redisCommand(["ZADD", rKey, now + PRESENCE_TTL_MS, memberId]);
  await redisCommand(["ZREMRANGEBYSCORE", rKey, "-inf", now]);
  await redisCommand(["EXPIRE", rKey, 60]);
  const count = await redisCommand<number>(["ZCARD", rKey]);
  return Math.max(1, Number(count ?? 1));
}
