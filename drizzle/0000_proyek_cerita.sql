CREATE TABLE `ai_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`job_type` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`error_message` text,
	`tokens_used` integer,
	`started_at` text,
	`finished_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ai_jobs_job_type_check" CHECK("job_type" IN ('storyline', 'storyboard', 'clip', 'render')),
	CONSTRAINT "ai_jobs_status_check" CHECK("status" IN ('queued', 'running', 'done', 'failed')),
	CONSTRAINT "ai_jobs_progress_check" CHECK("ai_jobs"."progress" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE INDEX `ai_jobs_project_created_idx` ON `ai_jobs` (`project_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_jobs_status_idx` ON `ai_jobs` (`status`);--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`idea` text NOT NULL,
	`platform` text DEFAULT 'tiktok' NOT NULL,
	`target_duration` integer DEFAULT 60 NOT NULL,
	`tone` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`model_provider` text DEFAULT 'anthropic' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "projects_platform_check" CHECK("platform" IN ('youtube', 'tiktok', 'reels')),
	CONSTRAINT "projects_status_check" CHECK("status" IN ('draft', 'in_progress', 'completed')),
	CONSTRAINT "projects_model_provider_check" CHECK("model_provider" IN ('anthropic', 'google', 'openai')),
	CONSTRAINT "projects_target_duration_check" CHECK("projects"."target_duration" > 0)
);
--> statement-breakpoint
CREATE INDEX `projects_updated_at_idx` ON `projects` (`updated_at`);