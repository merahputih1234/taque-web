ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lastRecordNudgeAt" TIMESTAMP(3);

ALTER TABLE "whatsapp_channel_settings"
    ADD COLUMN IF NOT EXISTS "recordNudgeEnabled" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "recordNudgeTimes" TEXT NOT NULL DEFAULT '10:00,13:00,16:00,19:00,21:30';

CREATE TABLE IF NOT EXISTS "daily_check_ins" (
    "userId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_check_ins_pkey" PRIMARY KEY ("userId", "dateKey")
);

DO $$ BEGIN
    ALTER TABLE "daily_check_ins"
        ADD CONSTRAINT "daily_check_ins_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
