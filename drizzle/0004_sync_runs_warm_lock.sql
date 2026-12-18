ALTER TABLE "sync_runs" ADD COLUMN "warmed" integer;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD COLUMN "warm_failed" integer;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD COLUMN "warm_units" integer;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD COLUMN "warm_ms" integer;--> statement-breakpoint
-- A run that died left its row "running"; two such rows would make the unique index fail to build.
UPDATE "sync_runs" SET "status" = 'failed', "finished_at" = now(), "error" = coalesce("error", 'stale') WHERE "status" = 'running' AND "started_at" < now() - interval '5 minutes';--> statement-breakpoint
CREATE UNIQUE INDEX "sync_runs_one_running" ON "sync_runs" USING btree ("status") WHERE "sync_runs"."status" = 'running';