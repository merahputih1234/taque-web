import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/password";
import { hashVerificationCode } from "@/lib/verification-code";
import { prisma } from "@/lib/prisma";

const MAX_ATTEMPTS = 5;
const ResetSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(8).max(128),
});

export async function POST(request: NextRequest) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = ResetSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Email, kode 6 digit, atau kata sandi tidak valid." }, { status: 400 });
  }

  const { email, code, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerifiedAt: true, isFrozen: true },
  });
  if (!user || !user.emailVerifiedAt || user.isFrozen) {
    return NextResponse.json({ error: "Kode reset tidak valid atau sudah kedaluwarsa." }, { status: 410 });
  }

  const challenge = await prisma.accountChallenge.findUnique({
    where: { userId_type: { userId: user.id, type: "PASSWORD_RESET" } },
  });
  const now = new Date();
  if (!challenge || challenge.expiresAt <= now) {
    return NextResponse.json({ error: "Kode reset tidak valid atau sudah kedaluwarsa. Minta kode baru." }, { status: 410 });
  }
  if (challenge.attempts >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: "Batas percobaan tercapai. Minta kode reset baru." }, { status: 429 });
  }

  const codeHash = hashVerificationCode(email, code);
  if (codeHash !== challenge.codeHash) {
    const attempt = await prisma.accountChallenge.updateMany({
      where: { id: challenge.id, expiresAt: { gt: now }, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (!attempt.count) {
      return NextResponse.json({ error: "Kode kedaluwarsa atau batas percobaan tercapai. Minta kode baru." }, { status: 429 });
    }
    const reachedLimit = challenge.attempts + 1 >= MAX_ATTEMPTS;
    return NextResponse.json({
      error: reachedLimit ? "Batas percobaan tercapai. Minta kode reset baru." : "Kode reset salah.",
    }, { status: reachedLimit ? 429 : 400 });
  }

  const passwordHash = await hashPassword(password);
  const changed = await prisma.$transaction(async (transaction) => {
    const consumed = await transaction.accountChallenge.deleteMany({
      where: {
        id: challenge.id,
        codeHash,
        expiresAt: { gt: now },
        attempts: { lt: MAX_ATTEMPTS },
      },
    });
    if (!consumed.count) return false;
    await transaction.user.update({ where: { id: user.id }, data: { passwordHash } });
    return true;
  });
  if (!changed) {
    return NextResponse.json({ error: "Kode reset sudah digunakan atau tidak berlaku." }, { status: 410 });
  }

  return NextResponse.json({ message: "Kata sandimu sudah diganti. Sekarang kamu bisa masuk lagi." });
}
