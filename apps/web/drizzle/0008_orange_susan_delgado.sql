ALTER TABLE "batches" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "cancel_tx_hash" text;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "cancel_explorer_url" text;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "refund_tx_hash" text;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "refund_explorer_url" text;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "refund_amount_stroops" text;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "refund_status" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "batches" ADD COLUMN "refund_failure_reason" text;--> statement-breakpoint
ALTER TABLE "pending_batches" ADD COLUMN "expires_at" timestamp with time zone;