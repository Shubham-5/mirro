CREATE TYPE "public"."ai_job_status" AS ENUM('waiting', 'reading', 'thinking', 'drawing', 'done', 'failed', 'undone');--> statement-breakpoint
CREATE TABLE "ai_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_id" uuid NOT NULL,
	"requested_by" uuid NOT NULL,
	"input" json NOT NULL,
	"status" "ai_job_status" DEFAULT 'waiting' NOT NULL,
	"error" text,
	"changes" json,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD CONSTRAINT "ai_jobs_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_jobs" ADD CONSTRAINT "ai_jobs_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_jobs_board_idx" ON "ai_jobs" USING btree ("board_id","created_at");