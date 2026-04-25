ALTER TABLE "deployments" ADD COLUMN "artifact_bucket" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "artifact_object_key" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "artifact_content_type" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "artifact_size_bytes" integer;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "image_tag" text;--> statement-breakpoint
ALTER TABLE "deployments" ADD COLUMN "image_digest" text;