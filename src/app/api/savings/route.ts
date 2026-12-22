import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { getAppDayRange, parseAppDate } from "@/lib/datetime";

const GoalSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().trim().min(1).default("Lainnya"),
  targetAmount: z.number().positive(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  targetDate: z.string().datetime().or(z.string().date()),
  autoAllocateEnabled: z.boolean().default(false),
  autoAllocateDay: z.number().int().min(1).max(31).nullable().optional(),
  autoAllocateAmount: z.number().nonnegative().default(0),
}).refine((body) => !body.autoAllocateEnabled || body.autoAllocateAmount > 0, {
  message: "Masukkan nominal otomatis yang lebih besar dari nol.",
  path: ["autoAllocateAmount"],
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const [goals, transactions, assets] = await Promise.all([
      prisma.savingsGoal.findMany({ where: { userId: user.id }, orderBy: [{ priority: "desc" }, { targetDate: "asc" }], include: { logs: { orderBy: { createdAt: "desc" } } } }),
      prisma.transaction.findMany({ where: { userId: user.id, source: { not: "ACCOUNT" } }, select: { type: true, amount: true } }),
      prisma.asset.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: "desc" }], select: { id: true, name: true, balance: true } }),
    ]);
    const walletBalance = transactions.reduce((sum, item) => sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
    return NextResponse.json({ today: getAppDayRange().start.toISOString(), walletBalance, assets: assets.map((asset) => ({ ...asset, balance: Number(asset.balance) })), goals: goals.map((goal) => ({ ...goal, targetAmount: Number(goal.targetAmount), currentAmount: Number(goal.currentAmount), autoAllocateAmount: Number(goal.autoAllocateAmount), logs: goal.logs.map((log) => ({ ...log, amount: Number(log.amount) })) })) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat tabungan." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = GoalSchema.parse(await request.json());
    const goal = await prisma.savingsGoal.create({ data: { userId: user.id, ...body, targetDate: parseAppDate(body.targetDate) } });
    return NextResponse.json({ ...goal, targetAmount: Number(goal.targetAmount), currentAmount: Number(goal.currentAmount) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menyimpan target." }, { status: 400 });
  }
}
