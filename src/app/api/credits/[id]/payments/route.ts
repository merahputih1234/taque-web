import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

const PaymentSchema = z.object({ amount: z.number().positive(), notes: z.string().optional(), paidAt: z.string().optional() });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = PaymentSchema.parse(await request.json());
    const { id } = await params;
    const result = await prisma.$transaction(async (tx) => {
      const credit = await tx.credit.findFirst({ where: { id, userId: user.id } });
      if (!credit) return null;
      const paid = Number(credit.paidAmount);
      const total = Number(credit.totalAmount);
      const nextPaid = Math.min(total, paid + body.amount);
      if (body.amount > total - paid) throw new Error("Nominal cicilan melebihi sisa tagihan.");
      await tx.creditPayment.create({
        data: { creditId: id, amount: body.amount, notes: body.notes, paidAt: body.paidAt ? new Date(body.paidAt) : new Date() },
      });
      return tx.credit.update({
        where: { id },
        data: { paidAmount: nextPaid, status: nextPaid >= total ? "PAID" : "PARTIAL" },
      });
    });
    if (!result) return NextResponse.json({ error: "Data kredit tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ...result, totalAmount: Number(result.totalAmount), paidAmount: Number(result.paidAmount) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mencatat cicilan." }, { status: 400 });
  }
}
