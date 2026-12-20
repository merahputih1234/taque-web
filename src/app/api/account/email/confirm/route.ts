import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { isAdminEmail } from "@/lib/admin";
import { hashVerificationCode } from "@/lib/verification-code";
import { prisma } from "@/lib/prisma";

const MAX_ATTEMPTS = 5;
const ConfirmationSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  if (isAdminEmail(user.email) || isAdminEmail(user.googleEmail)) {
    return NextResponse.json({ error: "Email akun admin utama tidak dapat diubah." }, { status: 409 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = ConfirmationSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Masukkan kode email 6 digit." }, { status: 400 });
  }

  const challenge = await prisma.accountChallenge.findUnique({
    where: { userId_type: { userId: user.id, type: "EMAIL_CHANGE" } },
  });
  const now = new Date();
  if (!challenge?.targetEmail || challenge.expiresAt <= now) {
    return NextResponse.json({ error: "Kode perubahan email tidak valid atau sudah kedaluwarsa." }, { status: 410 });
  }
  if (challenge.attempts >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: "Batas percobaan tercapai. Minta kode baru." }, { status: 429 });
  }

  const email = challenge.targetEmail;
  const codeHash = hashVerificationCode(email, parsed.data.code);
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
      error: reachedLimit ? "Batas percobaan tercapai. Minta kode baru." : "Kode perubahan email salah.",
    }, { status: reachedLimit ? 429 : 400 });
  }

  const conflict = await prisma.user.findFirst({
    where: {
      id: { not: user.id },
      OR: [{ email }, { googleEmail: email }],
    },
    select: { id: true },
  });
  if (conflict || isAdminEmail(email)) {
    return NextResponse.json({ error: "Email sudah digunakan atau tidak dapat dipakai." }, { status: 409 });
  }

  try {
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
      await transaction.user.update({
        where: { id: user.id },
        data: {
          email,
          emailVerifiedAt: now,
          emailVerificationTokenHash: null,
          emailVerificationExpiresAt: null,
          emailVerificationSentAt: null,
          emailVerificationAttempts: 0,
        },
      });
      return true;
    });
    if (!changed) {
      return NextResponse.json({ error: "Kode perubahan email sudah digunakan atau tidak berlaku." }, { status: 410 });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Email sudah digunakan akun lain." }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ message: "Email akunmu sudah diganti. Masuk lagi dengan email baru." });
}
