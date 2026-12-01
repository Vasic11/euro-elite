ALTER TABLE "sync_runs" ADD COLUMN "rows_changed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD COLUMN "cache_invalidated" boolean DEFAULT false NOT NULL;