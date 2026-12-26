-- deploy-safe: the replacement check allows the existing rows and adds support for a model-only choice.
ALTER TABLE "right_hand_brains" DROP CONSTRAINT "right_hand_brains_account_or_machine";--> statement-breakpoint
ALTER TABLE "right_hand_brains" ADD COLUMN IF NOT EXISTS "credential_id" uuid;--> statement-breakpoint
ALTER TABLE "channels" ADD COLUMN IF NOT EXISTS "dm_context" jsonb;--> statement-breakpoint
ALTER TABLE "instance_secrets" ADD COLUMN IF NOT EXISTS "endpoint" text;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'right_hand_brains'::regclass
    AND conname = 'right_hand_brains_credential_id_provider_credentials_id_fk') THEN
    ALTER TABLE "right_hand_brains" ADD CONSTRAINT "right_hand_brains_credential_id_provider_credentials_id_fk" FOREIGN KEY ("credential_id") REFERENCES "public"."provider_credentials"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "right_hand_brains" ADD CONSTRAINT "right_hand_brains_account_or_machine" CHECK ("right_hand_brains"."brain" = 'model' or "right_hand_brains"."brain_account_id" is not null or "right_hand_brains"."machine_id" is not null);