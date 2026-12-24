import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { summarizeDelivery } from "@/lib/whatsapp-announcement-log";

const AnnouncementSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  recipientIds: z.array(z.string().min(1).max(64)).min(1).max(100)
    .refine((ids) => new Set(ids).size === ids.length, "Penerima tidak boleh duplikat."),
}).strict();

type DeliveryResult = {
  userId: string;
  status: "sent" | "failed" | "skipped";
  reason?: string;
};

type AnnouncementLogEntry = {
  message: string;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdBy: string;
};

async function saveAnnouncementLog(entry: AnnouncementLogEntry) {
  try {
    await prisma.whatsAppAnnouncementLog.create({ data: entry });
  } catch (error) {
    // The bot has already delivered the message, so a failed log write must not hide that result.
    console.error("[Admin WhatsApp Announcement] Catatan pengiriman belum tersimpan:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function GET() {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  const logs = await prisma.whatsAppAnnouncementLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      message: true,
      recipientCount: true,
      sentCount: true,
      failedCount: true,
      createdBy: true,
      createdAt: true,
    },
  });
  return NextResponse.json({ logs });
}

export async function POST(request: NextRequest) {
  const admin = await getAdminAccount();
  if (!admin) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  const settings = await prisma.whatsAppChannelSetting.findUnique({
    where: { id: "global" },
    select: { announcementsEnabled: true },
  });
  if (settings?.announcementsEnabled === false) {
    return NextResponse.json({ error: "Pengumuman WhatsApp dinonaktifkan di Pengaturan WhatsApp." }, { status: 409 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = AnnouncementSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Isi pesan dan daftar penerima tidak valid." }, { status: 400 });
  }

  const { message, recipientIds } = parsed.data;
  const users = await prisma.user.findMany({
    where: {
      id: { in: recipientIds },
      phoneWa: { not: null },
      onboardingCompleted: true,
      isFrozen: false,
    },
    select: { id: true, name: true, phoneWa: true },
  });
  if (users.length !== recipientIds.length) {
    return NextResponse.json({
      error: "Sebagian penerima tidak lagi memenuhi syarat (akun aktif, onboarding selesai, dan nomor WhatsApp tertaut). Perbarui pilihan penerima.",
    }, { status: 400 });
  }

  const webhookUrl = process.env.WA_BOT_WEBHOOK_URL?.trim();
  const webhookSecret = process.env.WA_WEBHOOK_SECRET?.trim();
  if (!webhookUrl || !webhookSecret) {
    return NextResponse.json({ error: "Integrasi Bot WhatsApp belum dikonfigurasi." }, { status: 503 });
  }

  let response: Response;
  try {
    response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": webhookSecret },
      body: JSON.stringify({
        type: "announcement",
        message,
        notifications: users.map((user) => ({
          userId: user.id,
          name: user.name,
          phoneWa: user.phoneWa,
        })),
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    console.error("[Admin WhatsApp Announcement] Bot tidak dapat dihubungi:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Bot WhatsApp tidak dapat dihubungi. Periksa apakah bot sedang aktif." }, { status: 502 });
  }

  const result = await response.json().catch(() => null) as {
    ok?: boolean;
    results?: DeliveryResult[];
    error?: string;
  } | null;
  if (!Array.isArray(result?.results)) {
    return NextResponse.json({ error: result?.error || "Bot WhatsApp tidak mengembalikan hasil pengiriman." }, { status: 502 });
  }

  const validResults = result.results.filter((item) =>
    Boolean(item)
    && recipientIds.includes(item.userId)
    && (item.status === "sent" || item.status === "failed" || item.status === "skipped")
  );
  const resultIds = new Set(validResults.map((item) => item.userId));
  if (validResults.length !== recipientIds.length || resultIds.size !== recipientIds.length) {
    return NextResponse.json({ error: "Hasil pengiriman dari bot tidak lengkap. Periksa status bot sebelum mencoba ulang." }, { status: 502 });
  }

  const { recipientCount, sentCount, failedCount } = summarizeDelivery(validResults);
  await saveAnnouncementLog({
    message,
    recipientCount,
    sentCount,
    failedCount,
    createdBy: admin.email ?? admin.googleEmail ?? "admin",
  });

  const namesById = new Map(users.map((user) => [user.id, user.name]));
  return NextResponse.json({
    ok: response.ok && result.ok === true && failedCount === 0,
    sentCount,
    failedCount,
    results: validResults.map((item) => ({ ...item, name: namesById.get(item.userId) || "Pengguna TaQue" })),
  });
}
