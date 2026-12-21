CREATE TABLE "whatsapp_channel_settings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "dailyRecapEnabled" BOOLEAN NOT NULL DEFAULT false,
    "dailyRecapPhone" TEXT,
    "channelUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_channel_settings_pkey" PRIMARY KEY ("id")
);
