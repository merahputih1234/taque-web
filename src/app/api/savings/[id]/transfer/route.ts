import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

const TransferSchema = z.object({ type: z.enum(["DEPOSIT", "WITHDRAW"]), amount: z.number().positive(), notes: z.string().optional() });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = TransferSchema.parse(await request.json());
    const { id } = await params;
    const result = await prisma.$transaction(async (tx) => {
      const goal = await tx.savingsGoal.findFirst({ where: { id, userId: user.id } });
      if (!goal) return null;
      const current = Number(goal.currentAmount);
      const target = Number(goal.targetAmount);
      if (body.type === "WITHDRAW" && body.amount > current) throw new Error("Saldo tabungan tidak cukup.");
      if (body.type === "DEPOSIT" && current + body.amount > target) throw new Error("Setoran melebihi target tabungan.");
      const transactions = await tx.transaction.findMany({ where: { userId: goal.userId, source: { not: "ACCOUNT" } }, select: { type: true, amount: true } });
      const walletBalance = transactions.reduce((sum, item) => sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
      if (body.type === "DEPOSIT" && body.amount > walletBalance) throw new Error("Saldo dompet tidak cukup untuk setoran.");
      await tx.savingsLog.create({ data: { goalId: id, type: body.type, amount: body.amount, notes: body.notes } });
      await tx.transaction.create({
        data: {
          userId: goal.userId,
          type: body.type === "DEPOSIT" ? "EXPENSE" : "INCOME",
          category: "Tabungan",
          amount: body.amount,
          date: new Date(),
          description: `${body.type === "DEPOSIT" ? "Setor ke" : "Tarik dari"} ${goal.name}${body.notes ? ` · ${body.notes}` : ""}`,
          source: "SAVINGS",
          isRead: true,
        },
      });
      return tx.savingsGoal.update({
        where: { id },
        data: { currentAmount: body.type === "DEPOSIT" ? current + body.amount : current - body.amount },
      });
    });
    if (!result) return NextResponse.json({ error: "Target tabungan tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ...result, targetAmount: Number(result.targetAmount), currentAmount: Number(result.currentAmount) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memindahkan dana." }, { status: 400 });
  }
}
