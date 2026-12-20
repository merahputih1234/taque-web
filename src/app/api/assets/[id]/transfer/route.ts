import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const TransferSchema = z.object({
  type: z.enum(["DEPOSIT", "WITHDRAW"]),
  amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
  notes: z.string().trim().max(200).optional(),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = TransferSchema.parse(await request.json());
    const { id } = await params;
    const result = await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findFirst({ where: { id, userId: user.id } });
      if (!asset) return null;

      const totals = await tx.transaction.groupBy({
        by: ["type"],
        where: { userId: user.id },
        _sum: { amount: true },
      });
      const walletBalance = totals.reduce(
        (sum, item) => sum + (item.type === "INCOME" ? Number(item._sum.amount || 0) : -Number(item._sum.amount || 0)),
        0,
      );
      if (body.type === "DEPOSIT" && body.amount > walletBalance) {
        throw new Error("Saldo dompet tidak cukup untuk transfer ke aset.");
      }
      if (body.type === "WITHDRAW" && body.amount > Number(asset.balance)) {
        throw new Error("Saldo aset tidak cukup untuk ditarik.");
      }

      const updated = await tx.asset.updateMany({
        where: {
          id,
          userId: user.id,
          ...(body.type === "WITHDRAW" ? { balance: { gte: body.amount } } : {}),
        },
        data: { balance: body.type === "DEPOSIT" ? { increment: body.amount } : { decrement: body.amount } },
      });
      if (!updated.count) throw new Error("Saldo aset berubah. Muat ulang lalu coba lagi.");

      const transferAt = new Date();
      await tx.assetTransfer.create({
        data: { assetId: id, type: body.type, amount: body.amount, notes: body.notes, createdAt: transferAt },
      });
      await tx.transaction.create({
        data: {
          userId: user.id,
          type: body.type === "DEPOSIT" ? "EXPENSE" : "INCOME",
          category: "Transfer aset",
          amount: body.amount,
          date: transferAt,
          description: `${body.type === "DEPOSIT" ? "Pindah ke" : "Tarik dari"} ${asset.name}${body.notes ? ` · ${body.notes}` : ""}`,
          source: "ASSET",
          isRead: true,
        },
      });
      return tx.asset.findUniqueOrThrow({ where: { id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (!result) return NextResponse.json({ error: "Aset tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ...result, balance: Number(result.balance) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Saldo baru saja berubah. Muat ulang lalu coba lagi." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memindahkan dana." }, { status: 400 });
  }
}
