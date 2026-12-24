import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { findUserByMobileToken } from "@/lib/mobile-session";
import { readBearer } from "@/lib/mobile-token";
import { prismaBase } from "@/lib/prisma-base";
import { isValidReminderTime } from "@/lib/push-rules";

const Changes = z.object({
  pushRecordReminder: z.boolean().optional(),
  pushReminderTime: z.string().refine(isValidReminderTime, "Jam pengingat harus berformat JJ:MM.").optional(),
  pushBudgetAlert: z.boolean().optional(),
});

const fields = { pushRecordReminder: true, pushReminderTime: true, pushBudgetAlert: true } as const;

async function user(request: NextRequest) {
  const bearer = readBearer(request.headers.get("authorization"));
  return bearer ? findUserByMobileToken(bearer) : null;
}

const unauthorized = () => NextResponse.json({ error: "Masuk lagi untuk mengatur notifikasi." }, { status: 401 });

export async function GET(request: NextRequest) {
  const current = await user(request);
  if (!current) return unauthorized();
  return NextResponse.json({ pushRecordReminder: current.pushRecordReminder, pushReminderTime: current.pushReminderTime, pushBudgetAlert: current.pushBudgetAlert });
}

export async function PATCH(request: NextRequest) {
  const current = await user(request);
  if (!current) return unauthorized();
  const parsed = Changes.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Pengaturan notifikasi tidak valid." }, { status: 400 });
  const saved = await prismaBase.user.update({ where: { id: current.id }, data: parsed.data, select: fields });
  return NextResponse.json(saved);
}
