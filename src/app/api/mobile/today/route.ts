import { NextResponse, type NextRequest } from "next/server";
import { getAppDateKey, getAppDayRange } from "@/lib/datetime";
import { findUserByMobileToken } from "@/lib/mobile-session";
import { readBearer } from "@/lib/mobile-token";
import { prismaBase } from "@/lib/prisma-base";

/** For the app's recording alarm: did the user record anything today (WIB), or reply "nihil"? Same rule as the reminder cron. */
export async function GET(request: NextRequest) {
  const bearer = readBearer(request.headers.get("authorization"));
  const user = bearer ? await findUserByMobileToken(bearer) : null;
  if (!user) return NextResponse.json({ error: "Masuk lagi untuk melihat catatan hari ini." }, { status: 401 });
  const now = new Date();
  const { start, end } = getAppDayRange(now);
  const [transactions, checkIns] = await Promise.all([
    prismaBase.transaction.count({ where: { userId: user.id, date: { gte: start, lt: end } } }),
    prismaBase.dailyCheckIn.count({ where: { userId: user.id, dateKey: getAppDateKey(now) } }),
  ]);
  return NextResponse.json({ recorded: transactions + checkIns > 0 });
}
