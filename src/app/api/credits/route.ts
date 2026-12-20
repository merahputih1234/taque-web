import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { parseAppDate } from "@/lib/datetime";

const CreditSchema = z.object({
  type: z.enum(["RECEIVABLE", "DEBT"]),
  title: z.string().trim().min(1),
  personName: z.string().trim().min(1),
  personWa: z.string().trim().optional(),
  totalAmount: z.number().positive(),
  dueDate: z.string().datetime().or(z.string().date()),
  isSplitBill: z.boolean().default(false),
  participants: z.array(z.string().trim().min(1)).optional(),
  notes: z.string().optional(),
}).refine((body) => !body.isSplitBill || (body.type === "RECEIVABLE" && (body.participants?.length ?? 0) > 0), {
  message: "Split bill memerlukan minimal satu nama teman dan harus berupa piutang.",
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const credits = await prisma.credit.findMany({ where: { userId: user.id }, orderBy: { dueDate: "asc" }, include: { payments: true } });
    return NextResponse.json(credits.map((item) => ({
      ...item,
      totalAmount: Number(item.totalAmount),
      paidAmount: Number(item.paidAmount),
      payments: item.payments.map((payment) => ({ ...payment, amount: Number(payment.amount) })),
    })));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat kredit." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = CreditSchema.parse(await request.json());
    const makeCredit = (personName: string, totalAmount: number) => ({
      userId: user.id,
      type: body.type,
      title: body.title,
      personName,
      personWa: body.isSplitBill ? undefined : body.personWa,
      totalAmount,
      dueDate: parseAppDate(body.dueDate),
      isSplitBill: body.isSplitBill,
      notes: body.notes,
    });
    const credits = body.isSplitBill
      ? await prisma.$transaction(async (tx) => {
          const names = [...new Set(body.participants!.map((name) => name.trim()).filter(Boolean))];
          if (!names.length) throw new Error("Masukkan nama teman untuk split bill.");
          const totalCents = Math.round(body.totalAmount * 100);
          const shareCents = Math.floor(totalCents / names.length);
          const remainderCents = totalCents % names.length;
          const entries = [];
          for (const [index, name] of names.entries()) {
            entries.push(await tx.credit.create({
              data: makeCredit(name, (shareCents + (index < remainderCents ? 1 : 0)) / 100),
            }));
          }
          return entries;
        })
      : [await prisma.credit.create({ data: makeCredit(body.personName, body.totalAmount) })];
    return NextResponse.json(credits.map((credit) => ({ ...credit, totalAmount: Number(credit.totalAmount), paidAmount: Number(credit.paidAmount) })), { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menyimpan kredit." }, { status: 400 });
  }
}
