ALTER TABLE "organizations" ADD COLUMN "tax_estimator_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "payroll_drafts" ADD COLUMN "tax_summary" jsonb;