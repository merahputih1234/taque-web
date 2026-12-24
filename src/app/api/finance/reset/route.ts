import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const ResetSchema = z.object({
  confirmation: z.literal("RESET_KEUANGAN"),
});

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Isi permintaan reset harus berupa JSON yang valid." }, { status: 400 });
  }

  const parsed = ResetSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Konfirmasi reset tidak valid. Ketik RESET KEUANGAN untuk melanjutkan." },
      { status: 400 },
    );
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const transactions = await tx.transaction.deleteMany({ where: { userId: user.id } });
      const assets = await tx.asset.deleteMany({ where: { userId: user.id } });
      const credits = await tx.credit.deleteMany({ where: { userId: user.id } });
      const savingsGoals = await tx.savingsGoal.deleteMany({ where: { userId: user.id } });
      const budgetLimits = await tx.budgetLimit.deleteMany({ where: { userId: user.id } });
      const notifications = await tx.notification.deleteMany({ where: { userId: user.id } });
      // Notifikasi entries about the deleted money data go too; announcements from Admin TaQue stay.
      await tx.appNotification.deleteMany({ where: { userId: user.id, kind: { not: "ANNOUNCEMENT" } } });
      const recurringExpenses = await tx.recurringExpense.deleteMany({ where: { userId: user.id } });

      await tx.user.update({
        where: { id: user.id },
        data: {
          monthlyIncome: 0,
          dailyLimit: 0,
          streakCount: 0,
          lastRecordDate: null,
        },
      });

      return {
        transactions: transactions.count,
        assets: assets.count,
        credits: credits.count,
        savingsGoals: savingsGoals.count,
        budgetLimits: budgetLimits.count,
        notifications: notifications.count,
        recurringExpenses: recurringExpenses.count,
      };
    });

    return NextResponse.json({ ok: true, deleted });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Data keuangan belum bisa direset." },
      { status: 500 },
    );
  }
}
