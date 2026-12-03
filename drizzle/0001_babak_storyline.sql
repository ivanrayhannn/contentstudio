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
	CONSTRAINT "story_beats_duration_check" CHECK("story_beats"."duration_estimate" >= 0),
	CONSTRAINT "story_beats_content_length_check" CHECK(length("content") <= 1000)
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