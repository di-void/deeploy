ALTER TABLE "deployments" ADD COLUMN "uploaded_object_key" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "uploaded_bucket" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "uploaded_content_type" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "uploaded_size_bytes" integer;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "uploaded_etag" text;