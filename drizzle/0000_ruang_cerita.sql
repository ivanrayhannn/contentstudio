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
CREATE INDEX `projects_updated_at_idx` ON `projects` (`updated_at`);--> statement-breakpoint
CREATE TABLE `story_beats` (
	`id` text PRIMARY KEY NOT NULL,
	`storyline_id` text NOT NULL,
	`order_index` integer NOT NULL,
	`label` text NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`duration_estimate` integer DEFAULT 5 NOT NULL,
	FOREIGN KEY (`storyline_id`) REFERENCES `storylines`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "story_beats_label_check" CHECK("label" IN ('hook', 'konflik', 'penutup')),
	CONSTRAINT "story_beats_order_index_check" CHECK("story_beats"."order_index" >= 0),
	CONSTRAINT "story_beats_duration_check" CHECK("story_beats"."duration_estimate" >= 0)
);
--> statement-breakpoint
CREATE INDEX `story_beats_storyline_order_idx` ON `story_beats` (`storyline_id`,`order_index`);--> statement-breakpoint
CREATE TABLE `storylines` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "storylines_version_check" CHECK("storylines"."version" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `storylines_project_version_idx` ON `storylines` (`project_id`,`version`);