import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { sendPendingTaqueWelcome } from "@/lib/taque-whatsapp";
import { getTransactionStreak } from "@/lib/finance-insights";

const ProfileSchema = z.object({
  name: z.string().trim().min(1),
  jobTitle: z.string().optional(),
  phoneWa: z.string().optional(),
  monthlyIncome: z.number().nonnegative().max(9999999999999).optional(),
  dailyLimit: z.number().nonnegative().default(0),
  reminderEnabled: z.boolean().optional(),
  recapEnabled: z.boolean().optional(),
  recapTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id },
    select: { date: true },
  });
  return NextResponse.json(toProfileResponse(user, getTransactionStreak(transactions.map((item) => item.date))));
}

export async function PATCH(request: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) return unauthorizedResponse();
  try {
    const body = ProfileSchema.parse(await request.json());
    const shouldQueueWelcome = !currentUser.phoneWa?.trim()
      && Boolean(body.phoneWa?.trim())
      && !currentUser.whatsappWelcomeSentAt;
    const shouldCancelWelcome = body.phoneWa !== undefined && !body.phoneWa.trim();
    const user = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        ...body,
        ...(shouldQueueWelcome ? { whatsappWelcomePending: true } : {}),
        ...(shouldCancelWelcome ? { whatsappWelcomePending: false } : {}),
      },
    });
    if (user.whatsappWelcomePending) {
      try {
        await sendPendingTaqueWelcome(user.id);
      } catch (error) {
        console.error("[Profil] Salam WhatsApp tertunda:", error instanceof Error ? error.message : "unknown error");
        return NextResponse.json({
          error: "Profil tersimpan, tetapi salam WhatsApp belum terkirim. Nyalakan bot lalu simpan profil lagi untuk mencoba ulang.",
        }, { status: 502 });
      }
    }
    const transactions = await prisma.transaction.findMany({
      where: { userId: user.id },
      select: { date: true },
    });
    return NextResponse.json(toProfileResponse(user, getTransactionStreak(transactions.map((item) => item.date))));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memperbarui profil." }, { status: 400 });
  }
}

function toProfileResponse(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>, streakCount: number) {
  return {
    email: user.email ?? "",
    hasPassword: Boolean(user.passwordHash),
    name: user.name,
    jobTitle: user.jobTitle,
    phoneWa: user.phoneWa,
    monthlyIncome: Number(user.monthlyIncome),
    dailyLimit: Number(user.dailyLimit),
    reminderEnabled: user.reminderEnabled,
    recapEnabled: user.recapEnabled,
    recapTime: user.recapTime,
    streakCount,
  };
}
