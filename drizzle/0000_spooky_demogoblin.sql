CREATE TABLE "shared_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"size" bigint NOT NULL,
	"mime_type" text NOT NULL,
	"extension" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"storage_key" text NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"same_ip_only" boolean DEFAULT false NOT NULL,
	"sender_ip" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shared_texts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content" text NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"same_ip_only" boolean DEFAULT false NOT NULL,
	"sender_ip" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "shared_files_expires_at_idx" ON "shared_files" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "shared_files_sender_ip_idx" ON "shared_files" USING btree ("sender_ip");--> statement-breakpoint
CREATE INDEX "shared_files_pinned_created_idx" ON "shared_files" USING btree ("pinned","created_at");--> statement-breakpoint
CREATE INDEX "shared_texts_expires_at_idx" ON "shared_texts" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "shared_texts_sender_ip_idx" ON "shared_texts" USING btree ("sender_ip");--> statement-breakpoint
CREATE INDEX "shared_texts_pinned_created_idx" ON "shared_texts" USING btree ("pinned","created_at");