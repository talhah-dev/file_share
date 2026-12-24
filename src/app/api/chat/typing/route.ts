import { NextResponse } from "next/server";
import { z } from "zod";
import { setTypingStatus } from "@/lib/server/chat-typing";
import { getClientIp, jsonError } from "@/lib/server/request";

const typingSchema = z.object({
  senderId: z.string().trim().min(4).max(80),
  senderName: z.string().trim().min(1).max(32),
  scope: z.enum(["global", "same-ip", "nearby", "private"]).default("global"),
  roomId: z.string().uuid().optional().nullable(),
  isTyping: z.boolean().default(true),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = typingSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid typing payload", 400);
  }

  const clientIp = getClientIp(request);
  setTypingStatus({
    scope: parsed.data.scope,
    clientIp,
    roomId: parsed.data.scope === "private" ? parsed.data.roomId ?? null : null,
    senderId: parsed.data.senderId,
    senderName: parsed.data.senderName,
    isTyping: parsed.data.isTyping,
  });

  return NextResponse.json({ ok: true });
}
