import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount, isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { DEFAULT_RECORD_NUDGE_TIMES, parseRecordNudgeTimes } from "@/lib/record-nudge";

const SettingsSchema = z.object({
  dailyRecapsEnabled: z.boolean(),
  channelDailyRecapEnabled: z.boolean(),
  dailyRecapPhone: z.string().trim().max(32),
  channelUrl: z.string().trim().max(512),
  welcomeEnabled: z.boolean(),
  creditRemindersEnabled: z.boolean(),
  recurringRemindersEnabled: z.boolean(),
  weeklyRecapEnabled: z.boolean(),
  targetRemindersEnabled: z.boolean(),
  targetDailyRecapEnabled: z.boolean(),
  targetDailyRecapTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  monthEndRecapEnabled: z.boolean(),
  channelPromotionsEnabled: z.boolean(),
  channelPromotionTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  announcementsEnabled: z.boolean(),
  recordNudgeEnabled: z.boolean(),
  recordNudgeTimes: z.string().trim().max(64),
}).strict();

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
}

function isValidChannelUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && ["whatsapp.com", "www.whatsapp.com"].includes(url.hostname)
      && /^\/channel\/[A-Za-z0-9]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

async function getEligibleAccounts() {
  const users = await prisma.user.findMany({
    where: { phoneWa: { not: null }, recapEnabled: true, isFrozen: false },
    orderBy: { name: "asc" },
    select: {
      name: true,
      phoneWa: true,
      email: true,
      googleEmail: true,
      onboardingCompleted: true,
    },
  });
  const eligible = users
    .filter((user) =>
      user.onboardingCompleted || isAdminEmail(user.email) || isAdminEmail(user.googleEmail),
    )
    .map((user) => ({
      name: user.name,
      phoneWa: normalizePhone(user.phoneWa || ""),
    }))
    .filter((user) => /^62\d{8,13}$/.test(user.phoneWa));
  const phoneCounts = new Map<string, number>();
  for (const user of eligible) {
    phoneCounts.set(user.phoneWa, (phoneCounts.get(user.phoneWa) || 0) + 1);
  }
  return eligible.filter((user) => phoneCounts.get(user.phoneWa) === 1);
}

const settingsSelect = {
  dailyRecapsEnabled: true,
  channelDailyRecapEnabled: true,
  dailyRecapPhone: true,
  channelUrl: true,
  welcomeEnabled: true,
  creditRemindersEnabled: true,
  recurringRemindersEnabled: true,
  weeklyRecapEnabled: true,
  targetRemindersEnabled: true,
  targetDailyRecapEnabled: true,
  targetDailyRecapTime: true,
  monthEndRecapEnabled: true,
  channelPromotionsEnabled: true,
  channelPromotionTime: true,
  announcementsEnabled: true,
  recordNudgeEnabled: true,
  recordNudgeTimes: true,
} as const;

function logSettingsError(operation: "GET" | "PATCH", error: unknown) {
  const errorName = error instanceof Error ? error.name : "UnknownError";
  const prismaCode = typeof error === "object" && error !== null && "code" in error
    && typeof error.code === "string"
    ? error.code
    : undefined;

  console.error(`[Admin WhatsApp Settings] ${operation} failed.`, {
    errorName,
    ...(prismaCode ? { prismaCode } : {}),
  });
}

function settingsErrorResponse(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

type SettingsRecord = {
  dailyRecapsEnabled: boolean;
  channelDailyRecapEnabled: boolean;
  dailyRecapPhone: string | null;
  channelUrl: string | null;
  welcomeEnabled: boolean;
  creditRemindersEnabled: boolean;
  recurringRemindersEnabled: boolean;
  weeklyRecapEnabled: boolean;
  targetRemindersEnabled: boolean;
  targetDailyRecapEnabled: boolean;
  targetDailyRecapTime: string;
  monthEndRecapEnabled: boolean;
  channelPromotionsEnabled: boolean;
  channelPromotionTime: string;
  announcementsEnabled: boolean;
  recordNudgeEnabled: boolean;
  recordNudgeTimes: string;
};

function toSettingsResponse(settings: SettingsRecord | null) {
  return {
    dailyRecapsEnabled: settings?.dailyRecapsEnabled ?? true,
    channelDailyRecapEnabled: settings?.channelDailyRecapEnabled ?? false,
    dailyRecapPhone: settings?.dailyRecapPhone ?? "",
    channelUrl: settings?.channelUrl ?? "",
    welcomeEnabled: settings?.welcomeEnabled ?? true,
    creditRemindersEnabled: settings?.creditRemindersEnabled ?? true,
    recurringRemindersEnabled: settings?.recurringRemindersEnabled ?? true,
    weeklyRecapEnabled: settings?.weeklyRecapEnabled ?? true,
    targetRemindersEnabled: settings?.targetRemindersEnabled ?? true,
    targetDailyRecapEnabled: settings?.targetDailyRecapEnabled ?? true,
    targetDailyRecapTime: settings?.targetDailyRecapTime ?? "21:00",
    monthEndRecapEnabled: settings?.monthEndRecapEnabled ?? false,
    channelPromotionsEnabled: settings?.channelPromotionsEnabled ?? false,
    channelPromotionTime: settings?.channelPromotionTime ?? "09:00",
    announcementsEnabled: settings?.announcementsEnabled ?? true,
    recordNudgeEnabled: settings?.recordNudgeEnabled ?? true,
    recordNudgeTimes: settings?.recordNudgeTimes ?? DEFAULT_RECORD_NUDGE_TIMES,
  };
}

export async function GET() {
  try {
    if (!(await getAdminAccount())) {
      return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
    }

    const [saved, accounts] = await Promise.all([
      prisma.whatsAppChannelSetting.findUnique({ where: { id: "global" } }),
      getEligibleAccounts(),
    ]);
    return NextResponse.json({ settings: toSettingsResponse(saved), accounts });
  } catch (error) {
    logSettingsError("GET", error);
    return settingsErrorResponse("Pengaturan WhatsApp gagal dimuat. Coba lagi.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!(await getAdminAccount())) {
      return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
    }

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
    }

    const parsed = SettingsSchema.safeParse(input);
    if (!parsed.success) {
      return NextResponse.json({ error: "Pengaturan WhatsApp tidak valid." }, { status: 400 });
    }

    const recordNudgeTimes = parseRecordNudgeTimes(parsed.data.recordNudgeTimes);
    if (!recordNudgeTimes) {
      return NextResponse.json({
        error: "Jam pengingat mencatat harus berformat JJ:MM dipisah koma, paling banyak 6 jam.",
      }, { status: 400 });
    }
    const phoneWa = normalizePhone(parsed.data.dailyRecapPhone);
    if (parsed.data.dailyRecapPhone && !/^62\d{8,13}$/.test(phoneWa)) {
      return NextResponse.json({ error: "Pilih nomor WhatsApp Indonesia yang valid." }, { status: 400 });
    }
    if (parsed.data.channelUrl && !isValidChannelUrl(parsed.data.channelUrl)) {
      return NextResponse.json({
        error: "Masukkan tautan Channel WhatsApp dengan format https://whatsapp.com/channel/<kode>.",
      }, { status: 400 });
    }

    if (parsed.data.channelDailyRecapEnabled) {
      if (!phoneWa) {
        return NextResponse.json({ error: "Pilih akun TaQue untuk rekap Channel." }, { status: 400 });
      }
      if (!parsed.data.channelUrl || !isValidChannelUrl(parsed.data.channelUrl)) {
        return NextResponse.json({ error: "Masukkan tautan WhatsApp Channel yang valid." }, { status: 400 });
      }
      const accounts = await getEligibleAccounts();
      if (!accounts.some((account) => account.phoneWa === phoneWa)) {
        return NextResponse.json({
          error: "Nomor harus cocok dengan satu akun aktif yang mengaktifkan rekap harian di TaQue.",
        }, { status: 400 });
      }
    }
    if (parsed.data.channelPromotionsEnabled && !parsed.data.channelUrl) {
      return NextResponse.json({ error: "Masukkan tautan WhatsApp Channel untuk mengaktifkan promosi." }, { status: 400 });
    }

    const saved = await prisma.whatsAppChannelSetting.upsert({
      where: { id: "global" },
      create: {
        id: "global",
        ...parsed.data,
        recordNudgeTimes: recordNudgeTimes.join(","),
        dailyRecapPhone: phoneWa || null,
        channelUrl: parsed.data.channelUrl || null,
      },
      update: {
        ...parsed.data,
        recordNudgeTimes: recordNudgeTimes.join(","),
        dailyRecapPhone: phoneWa || null,
        channelUrl: parsed.data.channelUrl || null,
      },
      select: settingsSelect,
    });

    let botSync: { ok: boolean; message?: string } = {
      ok: false,
      message: "Pengaturan tersimpan, tetapi integrasi bot belum dikonfigurasi.",
    };
    const webhookUrl = process.env.WA_BOT_WEBHOOK_URL?.trim();
    const webhookSecret = process.env.WA_WEBHOOK_SECRET?.trim();
    if (webhookUrl && webhookSecret) {
      try {
        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-webhook-secret": webhookSecret },
          body: JSON.stringify({
            type: "settings_update",
            settings: {
              targetRemindersEnabled: saved.targetRemindersEnabled,
              targetDailyRecapEnabled: saved.targetDailyRecapEnabled,
              monthEndRecapEnabled: saved.monthEndRecapEnabled,
              targetDailyRecapTime: saved.targetDailyRecapTime,
              channelPromotionsEnabled: saved.channelPromotionsEnabled,
              channelPromotionTime: saved.channelPromotionTime,
              channelUrl: saved.channelUrl || "",
            },
          }),
          signal: AbortSignal.timeout(10_000),
        });
        const result = await response.json().catch(() => null) as { ok?: boolean } | null;
        botSync = response.ok && result?.ok === true
          ? { ok: true }
          : { ok: false, message: "Pengaturan tersimpan, tetapi fitur penjadwal bot belum tersinkron. Pastikan bot sudah diperbarui lalu simpan kembali." };
      } catch (error) {
        console.error("[Admin WhatsApp Settings] Sinkronisasi bot gagal:", error instanceof Error ? error.message : "unknown error");
        botSync = { ok: false, message: "Pengaturan tersimpan, tetapi bot tidak dapat dihubungi. Nyalakan bot lalu simpan kembali." };
      }
    }

    return NextResponse.json({ settings: toSettingsResponse(saved), botSync });
  } catch (error) {
    logSettingsError("PATCH", error);
    return settingsErrorResponse("Pengaturan WhatsApp gagal disimpan. Coba lagi.");
  }
}
