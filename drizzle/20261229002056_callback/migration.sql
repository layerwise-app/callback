CREATE TABLE `applications` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`job_id` text NOT NULL,
	`candidate_id` text NOT NULL,
	`stage_id` text NOT NULL,
	`number` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`source` text DEFAULT 'Careers page' NOT NULL,
	`lines` text DEFAULT '' NOT NULL,
	`answers` text NOT NULL,
	`file_id` text,
	`version` integer DEFAULT 1 NOT NULL,
	`stage_since` integer NOT NULL,
	`waiting_since` integer,
	`revealed_at` integer,
	`created_at` integer NOT NULL,
	`closed_at` integer,
	CONSTRAINT `fk_applications_job_id_jobs_id_fk` FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_applications_candidate_id_candidates_id_fk` FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_applications_stage_id_stages_id_fk` FOREIGN KEY (`stage_id`) REFERENCES `stages`(`id`)
);
--> statement-breakpoint
CREATE TABLE `candidates` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`line` text DEFAULT '' NOT NULL,
	`token` text NOT NULL UNIQUE,
	`created_at` integer NOT NULL,
	`last_active_at` integer NOT NULL,
	CONSTRAINT `fk_candidates_company_id_companies_id_fk` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `changes` (
	`seq` integer PRIMARY KEY AUTOINCREMENT,
	`company_id` text NOT NULL,
	`job_id` text,
	`candidate_id` text,
	`application_id` text,
	`member_id` text,
	`actor` text NOT NULL,
	`kind` text NOT NULL,
	`detail` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_changes_company_id_companies_id_fk` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `companies` (
	`id` text PRIMARY KEY,
	`slug` text NOT NULL UNIQUE,
	`name` text NOT NULL,
	`headline` text DEFAULT '' NOT NULL,
	`intro` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`region` text DEFAULT '' NOT NULL,
	`country` text DEFAULT 'US' NOT NULL,
	`timezone` text NOT NULL,
	`answer_days` integer NOT NULL,
	`keep_months` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `counters` (
	`key` text PRIMARY KEY,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `files` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`candidate_id` text NOT NULL,
	`application_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_files_candidate_id_candidates_id_fk` FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `interviewers` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`application_id` text NOT NULL,
	`stage_id` text NOT NULL,
	`member_id` text NOT NULL,
	`interview_id` text,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_interviewers_application_id_applications_id_fk` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_interviewers_member_id_members_id_fk` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `interviews` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`application_id` text NOT NULL,
	`stage_id` text NOT NULL,
	`status` text NOT NULL,
	`options` text NOT NULL,
	`minutes` integer NOT NULL,
	`starts_at` integer,
	`ends_at` integer,
	`place` text DEFAULT '' NOT NULL,
	`sequence` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_interviews_application_id_applications_id_fk` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`token_hash` text NOT NULL UNIQUE,
	`invited_by` text NOT NULL,
	`expires_at` integer NOT NULL,
	`accepted_at` integer,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_invitations_company_id_companies_id_fk` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`work` text DEFAULT '' NOT NULL,
	`first_month` text DEFAULT '' NOT NULL,
	`looking` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`region` text DEFAULT '' NOT NULL,
	`country` text DEFAULT 'US' NOT NULL,
	`workplace` text DEFAULT 'site' NOT NULL,
	`hours` text DEFAULT '' NOT NULL,
	`employment` text DEFAULT 'FULL_TIME' NOT NULL,
	`pay_from` integer,
	`pay_to` integer,
	`pay_unit` text DEFAULT 'HOUR' NOT NULL,
	`no_pay_reason` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`manager_id` text,
	`first_look` integer DEFAULT false NOT NULL,
	`published_at` integer,
	`closed_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_jobs_company_id_companies_id_fk` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_jobs_manager_id_members_id_fk` FOREIGN KEY (`manager_id`) REFERENCES `members`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`user_id` text,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`role` text NOT NULL,
	`timezone` text NOT NULL,
	`work_from` integer NOT NULL,
	`work_to` integer NOT NULL,
	`removed_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_members_company_id_companies_id_fk` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_members_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`candidate_id` text NOT NULL,
	`application_id` text NOT NULL,
	`member_id` text,
	`kind` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`email` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_messages_candidate_id_candidates_id_fk` FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`candidate_id` text NOT NULL,
	`application_id` text NOT NULL,
	`member_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_notes_candidate_id_candidates_id_fk` FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY,
	`job_id` text NOT NULL,
	`position` integer NOT NULL,
	`label` text NOT NULL,
	`kind` text NOT NULL,
	`required` integer DEFAULT false NOT NULL,
	`about_pay` integer DEFAULT false NOT NULL,
	CONSTRAINT `fk_questions_job_id_jobs_id_fk` FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `scorecards` (
	`id` text PRIMARY KEY,
	`company_id` text NOT NULL,
	`application_id` text NOT NULL,
	`stage_id` text NOT NULL,
	`member_id` text NOT NULL,
	`marks` text NOT NULL,
	`recommendation` integer,
	`summary` text DEFAULT '' NOT NULL,
	`sent_at` integer,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_scorecards_application_id_applications_id_fk` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `stages` (
	`id` text PRIMARY KEY,
	`job_id` text NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`length` text DEFAULT '' NOT NULL,
	`blurb` text DEFAULT '' NOT NULL,
	`criteria` text NOT NULL,
	CONSTRAINT `fk_stages_job_id_jobs_id_fk` FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `applications_job_candidate_idx` ON `applications` (`job_id`,`candidate_id`);--> statement-breakpoint
CREATE INDEX `applications_company_idx` ON `applications` (`company_id`);--> statement-breakpoint
CREATE INDEX `applications_candidate_idx` ON `applications` (`candidate_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `candidates_company_email_idx` ON `candidates` (`company_id`,`email`);--> statement-breakpoint
CREATE INDEX `changes_job_idx` ON `changes` (`job_id`,`seq`);--> statement-breakpoint
CREATE INDEX `changes_candidate_idx` ON `changes` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `files_candidate_idx` ON `files` (`candidate_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `interviewers_unique_idx` ON `interviewers` (`application_id`,`stage_id`,`member_id`);--> statement-breakpoint
CREATE INDEX `interviewers_member_idx` ON `interviewers` (`member_id`);--> statement-breakpoint
CREATE INDEX `interviewers_interview_idx` ON `interviewers` (`interview_id`);--> statement-breakpoint
CREATE INDEX `interviews_company_starts_idx` ON `interviews` (`company_id`,`starts_at`);--> statement-breakpoint
CREATE INDEX `interviews_application_idx` ON `interviews` (`application_id`);--> statement-breakpoint
CREATE INDEX `invitations_company_idx` ON `invitations` (`company_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `jobs_company_slug_idx` ON `jobs` (`company_id`,`slug`);--> statement-breakpoint
CREATE INDEX `jobs_manager_idx` ON `jobs` (`manager_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_company_user_idx` ON `members` (`company_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `members_user_idx` ON `members` (`user_id`);--> statement-breakpoint
CREATE INDEX `messages_candidate_idx` ON `messages` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `notes_candidate_idx` ON `notes` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `questions_job_idx` ON `questions` (`job_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `scorecards_unique_idx` ON `scorecards` (`application_id`,`stage_id`,`member_id`);--> statement-breakpoint
CREATE INDEX `stages_job_idx` ON `stages` (`job_id`);