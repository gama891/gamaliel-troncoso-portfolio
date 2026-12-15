ALTER TABLE "patient" ALTER COLUMN "last_name" SET DATA TYPE varchar(201);--> statement-breakpoint
ALTER TABLE "patient" ADD COLUMN IF NOT EXISTS "maternal_last_name" varchar(100);--> statement-breakpoint
ALTER TABLE "patient" ADD COLUMN IF NOT EXISTS "district" varchar(100);--> statement-breakpoint
ALTER TABLE "patient" ADD COLUMN IF NOT EXISTS "marital_status" varchar(20);
