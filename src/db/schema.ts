import {
  bigint,
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const sharedTexts = pgTable(
  "shared_texts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    content: text("content").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    sameIpOnly: boolean("same_ip_only").notNull().default(false),
    senderIp: text("sender_ip").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("shared_texts_expires_at_idx").on(table.expiresAt),
    index("shared_texts_sender_ip_idx").on(table.senderIp),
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
    senderIp: text("sender_ip").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("shared_files_expires_at_idx").on(table.expiresAt),
    index("shared_files_sender_ip_idx").on(table.senderIp),
    index("shared_files_pinned_created_idx").on(table.pinned, table.createdAt),
  ],
);

export type SharedTextRow = typeof sharedTexts.$inferSelect;
export type NewSharedTextRow = typeof sharedTexts.$inferInsert;
export type SharedFileRow = typeof sharedFiles.$inferSelect;
export type NewSharedFileRow = typeof sharedFiles.$inferInsert;
