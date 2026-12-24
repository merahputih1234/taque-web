-- AlterTable
ALTER TABLE "users" ADD COLUMN     "pushBudgetAlert" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pushRecordReminder" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pushReminderSentOn" TEXT,
ADD COLUMN     "pushReminderTime" TEXT NOT NULL DEFAULT '20:00';

-- CreateTable
CREATE TABLE "push_devices" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "mobileSessionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");

-- CreateIndex
CREATE INDEX "push_devices_userId_idx" ON "push_devices"("userId");

-- AddForeignKey
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_mobileSessionId_fkey" FOREIGN KEY ("mobileSessionId") REFERENCES "mobile_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

