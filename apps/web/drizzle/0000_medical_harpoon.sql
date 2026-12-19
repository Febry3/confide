CREATE TABLE "audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"action" text NOT NULL,
	"actor_email" text DEFAULT '' NOT NULL,
	"actor_name" text DEFAULT '' NOT NULL,
	"entity_type" text DEFAULT '' NOT NULL,
	"entity_id" text DEFAULT '' NOT NULL,
	"summary" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "batch_claims" (
	"id" text PRIMARY KEY NOT NULL,
	"batch_id" text NOT NULL,
	"invoice_id" text NOT NULL,
	"recipient_label" text NOT NULL,
	"recipient_email" text,
	"amount_usdc_stroops" text NOT NULL,
	"amount_usdc" text NOT NULL,
	"claim_token" text NOT NULL,
	"claim_link" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "batches" (
	"batch_id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"merkle_root_decimal" text NOT NULL,
	"merkle_root_hex" text NOT NULL,
	"total_usdc_stroops" text NOT NULL,
	"total_usdc" text NOT NULL,
	"escrow_adapter" text NOT NULL,
	"escrow_contract_id" text NOT NULL,
	"escrow_status" text NOT NULL,
	"escrow_deploy_tx_hash" text NOT NULL,
	"escrow_fund_tx_hash" text NOT NULL,
	"escrow_explorer_url" text NOT NULL,
	"soroban_adapter" text NOT NULL,
	"verifier_contract_id" text NOT NULL,
	"commit_tx_hash" text NOT NULL,
	"commit_explorer_url" text NOT NULL,
	"fystack_transfer_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "emails" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"kind" text NOT NULL,
	"recipient_email" text NOT NULL,
	"recipient_name" text NOT NULL,
	"subject" text NOT NULL,
	"html_body" text NOT NULL,
	"text_preview" text DEFAULT '' NOT NULL,
	"delivery_mode" text NOT NULL,
	"status" text NOT NULL,
	"provider_message_id" text,
	"batch_id" text,
	"invoice_id" text,
	"invoice_ref" text,
	"claim_link" text,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "escrow_releases" (
	"id" text PRIMARY KEY NOT NULL,
	"escrow_contract_id" text NOT NULL,
	"recipient_address" text NOT NULL,
	"amount_stroops" text NOT NULL,
	"claim_ref_hex" text NOT NULL,
	"tx_hash" text NOT NULL,
	"explorer_url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fystack_transfers" (
	"transfer_id" text PRIMARY KEY NOT NULL,
	"idempotency_key" text NOT NULL,
	"organization_id" text,
	"batch_id" text NOT NULL,
	"wallet_id" text NOT NULL,
	"adapter" text NOT NULL,
	"destination_address" text NOT NULL,
	"amount_stroops" text NOT NULL,
	"asset_id" text NOT NULL,
	"status" text NOT NULL,
	"tx_hash" text,
	"explorer_url" text,
	"failure_reason" text,
	"poll_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fystack_wallets" (
	"wallet_id" text PRIMARY KEY NOT NULL,
	"organization_id" text,
	"workspace_id" text DEFAULT '' NOT NULL,
	"stellar_address" text NOT NULL,
	"xlm_balance_stroops" text DEFAULT '0' NOT NULL,
	"usdc_balance_stroops" text DEFAULT '0' NOT NULL,
	"usdc_trustline_active" boolean DEFAULT false NOT NULL,
	"adapter_mode" text DEFAULT 'stub-fystack-mpc-treasury' NOT NULL,
	"stub_config" jsonb,
	"provisioned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"theme" text NOT NULL,
	"accent_color" text NOT NULL,
	"legal_header" text DEFAULT '' NOT NULL,
	"payment_footer" text DEFAULT '' NOT NULL,
	"default_notes" text DEFAULT '' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"template_id" text,
	"invoice_number" text NOT NULL,
	"recipient_name" text NOT NULL,
	"recipient_email" text NOT NULL,
	"tax_id" text DEFAULT '' NOT NULL,
	"kyc_verified" boolean DEFAULT true NOT NULL,
	"local_currency" text NOT NULL,
	"line_items" jsonb NOT NULL,
	"local_amount" numeric(24, 2) NOT NULL,
	"milestone" text NOT NULL,
	"due_date" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'saved' NOT NULL,
	"last_emailed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nullifiers" (
	"nullifier_hash" text PRIMARY KEY NOT NULL,
	"batch_id" text,
	"spent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization_members" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'finance_admin' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_members_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"legal_name" text DEFAULT '' NOT NULL,
	"slug" text NOT NULL,
	"regions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"policy_cap_usd" integer DEFAULT 10000 NOT NULL,
	"strict_kyc" boolean DEFAULT false NOT NULL,
	"tax_id" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pending_batches" (
	"batch_id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"merkle_root_decimal" text NOT NULL,
	"merkle_root_hex" text NOT NULL,
	"total_usdc_stroops" text NOT NULL,
	"total_usdc" text NOT NULL,
	"leaves" jsonb NOT NULL,
	"quotes" jsonb NOT NULL,
	"escrow" jsonb NOT NULL,
	"fystack_transfer_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "treasury_stub_state" (
	"id" text PRIMARY KEY NOT NULL,
	"xlm_balance_stroops" text DEFAULT '100000000000' NOT NULL,
	"usdc_balance_stroops" text DEFAULT '500000000000' NOT NULL,
	"usdc_trustline_active" boolean DEFAULT true NOT NULL,
	"transfer_behavior" text DEFAULT 'auto' NOT NULL,
	"pending_polls_before_executed" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'finance_admin' NOT NULL,
	"password_hash" text NOT NULL,
	"password_salt" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_claims" ADD CONSTRAINT "batch_claims_batch_id_batches_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("batch_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_fystack_transfer_id_fystack_transfers_transfer_id_fk" FOREIGN KEY ("fystack_transfer_id") REFERENCES "public"."fystack_transfers"("transfer_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_batch_id_batches_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("batch_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fystack_transfers" ADD CONSTRAINT "fystack_transfers_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fystack_wallets" ADD CONSTRAINT "fystack_wallets_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_templates" ADD CONSTRAINT "invoice_templates_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_template_id_invoice_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."invoice_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nullifiers" ADD CONSTRAINT "nullifiers_batch_id_batches_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("batch_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_batches" ADD CONSTRAINT "pending_batches_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_batches" ADD CONSTRAINT "pending_batches_fystack_transfer_id_fystack_transfers_transfer_id_fk" FOREIGN KEY ("fystack_transfer_id") REFERENCES "public"."fystack_transfers"("transfer_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_events_org_created_idx" ON "audit_events" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "batch_claims_batch_invoice_unique" ON "batch_claims" USING btree ("batch_id","invoice_id");--> statement-breakpoint
CREATE INDEX "batch_claims_batch_idx" ON "batch_claims" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "batches_org_created_idx" ON "batches" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "emails_org_sent_idx" ON "emails" USING btree ("organization_id","sent_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "emails_batch_idx" ON "emails" USING btree ("batch_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fystack_transfers_idempotency_key_unique" ON "fystack_transfers" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "fystack_transfers_batch_idx" ON "fystack_transfers" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "fystack_transfers_org_idx" ON "fystack_transfers" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "invoice_templates_org_idx" ON "invoice_templates" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "invoices_org_created_idx" ON "invoices" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "nullifiers_batch_idx" ON "nullifiers" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "organization_members_user_idx" ON "organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_unique" ON "organizations" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "pending_batches_org_created_idx" ON "pending_batches" USING btree ("organization_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");