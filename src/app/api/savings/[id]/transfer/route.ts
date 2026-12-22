import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

const TransferSchema = z.object({
  type: z.enum(["DEPOSIT", "WITHDRAW"]),
  amount: z.number().positive(),
  notes: z.string().optional(),
  // Without assetId the money moves to or from the wallet; with it, to or from that asset.
  assetId: z.string().min(1).optional(),
});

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

      const isDeposit = body.type === "DEPOSIT";
      let counterpartName = "dompet";
      if (body.assetId) {
        const asset = await tx.asset.findFirst({ where: { id: body.assetId, userId: user.id } });
        if (!asset) throw new Error("Aset tidak ditemukan.");
        counterpartName = asset.name;
        const amount = new Prisma.Decimal(body.amount);
        const updated = await tx.asset.updateMany({
          where: { id: asset.id, userId: user.id, ...(isDeposit ? { balance: { gte: amount } } : {}) },
          data: { balance: isDeposit ? { decrement: amount } : { increment: amount } },
        });
        if (!updated.count) throw new Error(`Saldo ${asset.name} tidak cukup untuk setoran.`);
        await tx.assetTransfer.create({
          data: {
            assetId: asset.id,
            type: isDeposit ? "WITHDRAW" : "DEPOSIT",
            amount,
            notes: `${isDeposit ? "Setor ke" : "Tarik dari"} tabungan ${goal.name}`,
          },
        });
      } else if (isDeposit) {
        const transactions = await tx.transaction.findMany({ where: { userId: goal.userId, source: { not: "ACCOUNT" } }, select: { type: true, amount: true } });
        const walletBalance = transactions.reduce((sum, item) => sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
        if (body.amount > walletBalance) throw new Error("Saldo dompet tidak cukup untuk setoran.");
      }

      await tx.savingsLog.create({
        data: { goalId: id, type: body.type, amount: body.amount, notes: body.assetId ? `${isDeposit ? "Dari" : "Ke"} ${counterpartName}` : body.notes },
      });
      await tx.transaction.create({
        data: {
          userId: goal.userId,
          type: isDeposit ? "EXPENSE" : "INCOME",
          category: "Tabungan",
          amount: body.amount,
          date: new Date(),
          description: body.assetId
            ? `${isDeposit ? "Setor ke" : "Tarik dari"} ${goal.name} ${isDeposit ? "dari" : "ke"} ${counterpartName}`
            : `${isDeposit ? "Setor ke" : "Tarik dari"} ${goal.name}${body.notes ? ` · ${body.notes}` : ""}`,
          // ACCOUNT keeps an asset-funded move out of the wallet balance, like other asset transactions.
          source: body.assetId ? "ACCOUNT" : "SAVINGS",
          isRead: true,
        },
      });
      return tx.savingsGoal.update({
        where: { id },
        data: { currentAmount: isDeposit ? current + body.amount : current - body.amount },
      });
    }, { isolationLevel: "Serializable" });
    if (!result) return NextResponse.json({ error: "Target tabungan tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ...result, targetAmount: Number(result.targetAmount), currentAmount: Number(result.currentAmount) });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2034") {
      return NextResponse.json({ error: "Saldo baru saja berubah. Muat ulang lalu coba lagi." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memindahkan dana." }, { status: 400 });
  }
}
