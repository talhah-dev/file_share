ALTER TABLE "chat_messages" ADD COLUMN "scope" text DEFAULT 'global' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "sender_ip" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "longitude" double precision;--> statement-breakpoint
CREATE INDEX "chat_messages_scope_created_idx" ON "chat_messages" USING btree ("scope","created_at");--> statement-breakpoint
CREATE INDEX "chat_messages_sender_ip_idx" ON "chat_messages" USING btree ("sender_ip");