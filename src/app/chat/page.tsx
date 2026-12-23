import type { Metadata } from "next";
import { ChatRoom } from "@/components/chat/chat-room";

export const metadata: Metadata = {
  title: "Global Chat",
  description: "Open global group chat inside Filzo.",
};

export default function ChatPage() {
  return <ChatRoom />;
}
