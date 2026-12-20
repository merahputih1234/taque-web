import { NextResponse } from "next/server";
import { getAdminAccount } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const dbStarted = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Math.round(performance.now() - dbStarted);
  const [accountCount, frozenAccountCount, newAccounts, recentTransactions] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isFrozen: true } }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.transaction.count({ where: { createdAt: { gte: since } } }),
  ]);
  const memoryUsage = process.memoryUsage();

  return NextResponse.json({
    accountCount,
    frozenAccountCount,
    newAccountsLast30Days: newAccounts,
    transactionsLast30Days: recentTransactions,
    dbLatencyMs,
    serverUptimeSeconds: Math.floor(process.uptime()),
    heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
  });
}
