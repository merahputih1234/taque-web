import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import { sendPendingTaqueWelcome } from "@/lib/taque-whatsapp";
import { getAppDayRange, parseAppDate } from "@/lib/datetime";

const OnboardingSchema = z.object({
  onboardingGoal: z.enum(["expense-control", "build-savings", "track-income", "manage-debt"]),
  jobTitle: z.string().trim().max(80).default(""),
  monthlyIncome: z.number().nonnegative().max(9999999999999),
  dailyLimit: z.number().nonnegative().max(9999999999999),
  firstGoalName: z.string().trim().min(1).max(70),
  firstGoalAmount: z.number().positive().max(9999999999999),
  firstGoalTargetDate: z.string().date(),
  reminderEnabled: z.boolean(),
  recapEnabled: z.boolean(),
  recapTime: z.string().regex(/^\d{2}:\d{2}$/),
  phoneWa: z.string().trim().max(32).default(""),
  name: z.string().trim().min(2).max(40),
});

function onboardingResponse(user: NonNullable<Awaited<ReturnType<typeof getAuthenticatedUser>>>) {
  return {
    userId: user.id,
    onboardingCompleted: user.onboardingCompleted,
    isAdmin: isAdminEmail(user.email) || isAdminEmail(user.googleEmail),
    onboardingGoal: user.onboardingGoal,
    jobTitle: user.jobTitle ?? "",
    monthlyIncome: Number(user.monthlyIncome),
    dailyLimit: Number(user.dailyLimit),
    reminderEnabled: user.reminderEnabled,
    recapEnabled: user.recapEnabled,
    recapTime: user.recapTime,
    phoneWa: user.phoneWa ?? "",
    name: user.name,
  };
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return unauthorizedResponse();
  return NextResponse.json(onboardingResponse(user));
}

export async function POST(request: NextRequest) {
  const currentUser = await getAuthenticatedUser();
  if (!currentUser) return unauthorizedResponse();
  if (currentUser.onboardingCompleted) {
    if (!currentUser.whatsappWelcomePending) {
      return NextResponse.json({ error: "Kuesioner akun sudah selesai." }, { status: 409 });
    }
    try {
      await sendPendingTaqueWelcome(currentUser.id);
      return NextResponse.json({ ok: true, name: currentUser.name });
    } catch (error) {
      console.error("[Onboarding] Salam WhatsApp tertunda:", error instanceof Error ? error.message : "unknown error");
      return NextResponse.json({ error: error instanceof Error ? error.message : "Salam WhatsApp belum berhasil dikirim." }, { status: 502 });
    }
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = OnboardingSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali jawaban kuesioner dan nama pengguna." }, { status: 400 });
  }

  const {
    firstGoalName,
    firstGoalAmount,
    firstGoalTargetDate,
    ...userData
  } = parsed.data;
  const firstGoalTargetDateValue = parseAppDate(firstGoalTargetDate);
  if (firstGoalTargetDateValue < getAppDayRange().start) {
    return NextResponse.json({ error: "Tenggat target harus hari ini atau setelahnya." }, { status: 400 });
  }
  const user = await prisma.$transaction(async (tx) => {
    const updatedUser = await tx.user.update({
      where: { id: currentUser.id },
      data: {
        ...userData,
        onboardingCompleted: true,
        whatsappWelcomePending: Boolean(parsed.data.phoneWa.trim()),
      },
    });
    const existingGoal = await tx.savingsGoal.findFirst({
      where: { userId: currentUser.id },
      select: { id: true },
    });
    if (!existingGoal) {
      await tx.savingsGoal.create({
        data: {
          userId: currentUser.id,
          name: firstGoalName,
          category: "Dana Darurat",
          targetAmount: firstGoalAmount,
          targetDate: firstGoalTargetDateValue,
          priority: "HIGH",
        },
      });
    }
    return updatedUser;
  });
  if (user.whatsappWelcomePending) {
    try {
      await sendPendingTaqueWelcome(user.id);
    } catch (error) {
      console.error("[Onboarding] Salam WhatsApp tertunda:", error instanceof Error ? error.message : "unknown error");
      return NextResponse.json({
        error: "Akun berhasil disiapkan, tetapi salam WhatsApp belum terkirim. Nyalakan bot lalu tekan tombol selesai lagi untuk mencoba ulang.",
      }, { status: 502 });
    }
  }
  return NextResponse.json({ ok: true, name: user.name });
}
