import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { hashVerificationCode } from "@/lib/verification-code";

const MAX_VERIFICATION_ATTEMPTS = 5;
const VerificationSchema = z.object({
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

  const parsed = VerificationSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Email, kode verifikasi, atau kata sandi tidak valid." }, { status: 400 });
  }

  const { email, code, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      emailVerificationTokenHash: true,
      emailVerificationExpiresAt: true,
      emailVerificationAttempts: true,
      emailVerifiedAt: true,
      googleEmail: true,
    },
  });
  const now = new Date();
  if (
    !user
    || user.emailVerifiedAt
    || user.googleEmail
    || !user.emailVerificationTokenHash
    || !user.emailVerificationExpiresAt
    || user.emailVerificationExpiresAt <= now
  ) {
    return NextResponse.json({ error: "Kode verifikasi tidak valid atau sudah kedaluwarsa. Minta kode baru." }, { status: 410 });
  }

  const codeHash = hashVerificationCode(email, code);
  if (codeHash !== user.emailVerificationTokenHash) {
    if (user.emailVerificationAttempts >= MAX_VERIFICATION_ATTEMPTS) {
      return NextResponse.json({ error: "Batas percobaan tercapai. Minta kode verifikasi baru." }, { status: 429 });
    }

    const attempt = await prisma.user.updateMany({
      where: {
        id: user.id,
        emailVerificationTokenHash: user.emailVerificationTokenHash,
        emailVerifiedAt: null,
        googleEmail: null,
        emailVerificationExpiresAt: { gt: now },
        emailVerificationAttempts: { lt: MAX_VERIFICATION_ATTEMPTS },
      },
      data: { emailVerificationAttempts: { increment: 1 } },
    });
    if (!attempt.count) {
      return NextResponse.json({ error: "Kode verifikasi kedaluwarsa atau batas percobaan tercapai. Minta kode baru." }, { status: 429 });
    }
    const reachedLimit = user.emailVerificationAttempts + 1 >= MAX_VERIFICATION_ATTEMPTS;
    return NextResponse.json({
      error: reachedLimit
        ? "Batas percobaan tercapai. Minta kode verifikasi baru."
        : "Kode verifikasi salah.",
    }, { status: reachedLimit ? 429 : 400 });
  }

  if (user.emailVerificationAttempts >= MAX_VERIFICATION_ATTEMPTS) {
    return NextResponse.json({ error: "Batas percobaan tercapai. Minta kode verifikasi baru." }, { status: 429 });
  }

  const passwordHash = await hashPassword(password);
  const verified = await prisma.user.updateMany({
    where: {
      id: user.id,
      emailVerificationTokenHash: user.emailVerificationTokenHash,
      emailVerifiedAt: null,
      googleEmail: null,
      emailVerificationExpiresAt: { gt: now },
      emailVerificationAttempts: { lt: MAX_VERIFICATION_ATTEMPTS },
    },
    data: {
      passwordHash,
      emailVerifiedAt: now,
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
      emailVerificationSentAt: null,
      emailVerificationAttempts: 0,
    },
  });
  if (!verified.count) {
    return NextResponse.json({ error: "Kode verifikasi sudah digunakan atau tidak berlaku. Minta kode baru." }, { status: 410 });
  }

  return NextResponse.json({ message: "Emailmu sudah terverifikasi. Sekarang kamu bisa masuk ke TaQue." });
}
