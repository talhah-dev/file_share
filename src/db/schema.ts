import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const sharedTexts = pgTable(
  "shared_texts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    content: text("content").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    sameIpOnly: boolean("same_ip_only").notNull().default(false),
    roomCode: text("room_code"),
    senderIp: text("sender_ip").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("shared_texts_expires_at_idx").on(table.expiresAt),
    index("shared_texts_sender_ip_idx").on(table.senderIp),
    index("shared_texts_room_code_idx").on(table.roomCode),
    index("shared_texts_pinned_created_idx").on(table.pinned, table.createdAt),
  ],
);

export const sharedFiles = pgTable(
  "shared_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    mimeType: text("mime_type").notNull(),
    extension: text("extension").notNull().default(""),
    category: text("category").notNull().default("other"),
    storageKey: text("storage_key").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    sameIpOnly: boolean("same_ip_only").notNull().default(false),
    roomCode: text("room_code"),
    groupId: uuid("group_id"),
    groupLabel: text("group_label"),
    senderIp: text("sender_ip").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("shared_files_expires_at_idx").on(table.expiresAt),
    index("shared_files_sender_ip_idx").on(table.senderIp),
    index("shared_files_room_code_idx").on(table.roomCode),
    index("shared_files_group_id_idx").on(table.groupId),
    index("shared_files_pinned_created_idx").on(table.pinned, table.createdAt),
  ],
);

export const chatRooms = pgTable(
  "chat_rooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("chat"),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("chat_rooms_expires_at_idx").on(table.expiresAt),
    index("chat_rooms_created_at_idx").on(table.createdAt),
    index("chat_rooms_kind_idx").on(table.kind),
  ],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    senderId: text("sender_id").notNull(),
    senderName: text("sender_name").notNull(),
    kind: text("kind").notNull().default("text"),
    content: text("content").notNull(),
    audioUrl: text("audio_url"),
    audioDurationMs: integer("audio_duration_ms"),
    scope: text("scope").notNull().default("global"),
    roomId: uuid("room_id").references(() => chatRooms.id, {
      onDelete: "cascade",
    }),
    senderIp: text("sender_ip").notNull().default(""),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    replyToId: uuid("reply_to_id"),
    replyToSender: text("reply_to_sender"),
    replyToPreview: text("reply_to_preview"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("chat_messages_expires_at_idx").on(table.expiresAt),
    index("chat_messages_created_at_idx").on(table.createdAt),
    index("chat_messages_scope_created_idx").on(table.scope, table.createdAt),
    index("chat_messages_room_id_idx").on(table.roomId),
    index("chat_messages_sender_ip_idx").on(table.senderIp),
  ],
);

export const chatMessageReactions = pgTable(
  "chat_message_reactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    senderId: text("sender_id").notNull(),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("chat_message_reactions_message_id_idx").on(table.messageId),
    uniqueIndex("chat_message_reactions_unique_idx").on(
      table.messageId,
      table.senderId,
      table.emoji,
    ),
  ],
);

export const chatRoomReads = pgTable(
  "chat_room_reads",
  {
    roomKey: text("room_key").notNull(),
    senderId: text("sender_id").notNull(),
    lastReadAt: timestamp("last_read_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.roomKey, table.senderId] }),
    index("chat_room_reads_last_read_idx").on(table.lastReadAt),
  ],
);

export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("admin"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("admin_users_email_idx").on(table.email)],
);

export const siteVisits = pgTable(
  "site_visits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    visitorId: text("visitor_id").notNull(),
    path: text("path").notNull().default("/"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("site_visits_created_at_idx").on(table.createdAt),
    index("site_visits_visitor_id_idx").on(table.visitorId),
  ],
);

export type SharedTextRow = typeof sharedTexts.$inferSelect;
export type NewSharedTextRow = typeof sharedTexts.$inferInsert;
export type SharedFileRow = typeof sharedFiles.$inferSelect;
export type NewSharedFileRow = typeof sharedFiles.$inferInsert;
export type ChatRoomRow = typeof chatRooms.$inferSelect;
export type NewChatRoomRow = typeof chatRooms.$inferInsert;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type NewChatMessageRow = typeof chatMessages.$inferInsert;
export type ChatMessageReactionRow = typeof chatMessageReactions.$inferSelect;
export type ChatRoomReadRow = typeof chatRoomReads.$inferSelect;
export type AdminUserRow = typeof adminUsers.$inferSelect;
export type SiteVisitRow = typeof siteVisits.$inferSelect;
