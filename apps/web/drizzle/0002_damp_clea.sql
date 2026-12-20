CREATE TABLE "payees" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"type" text DEFAULT 'contractor' NOT NULL,
	"tax_id" text DEFAULT '' NOT NULL,
	"kyc_verified" boolean DEFAULT false NOT NULL,
	"payout_currency" text NOT NULL,
	"default_gross_amount" numeric(24, 2) NOT NULL,
	"tax_profile" jsonb,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payees" ADD CONSTRAINT "payees_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payees_org_email_unique" ON "payees" USING btree ("organization_id","email");--> statement-breakpoint
CREATE INDEX "payees_org_idx" ON "payees" USING btree ("organization_id","created_at" DESC NULLS LAST);