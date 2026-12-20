import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createVerificationCode } from "@/lib/verification-code";
import { isEmailVerificationConfigured, sendPasswordResetCode } from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";

const RequestSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});
const GENERIC_MESSAGE = "Jika akun tersedia, kode reset akan dikirim ke email terdaftar.";

export async function POST(request: NextRequest) {
  if (!isEmailVerificationConfigured()) {
    return NextResponse.json({ error: "Reset kata sandi belum aktif. Periksa konfigurasi email." }, { status: 503 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Masukkan alamat email yang valid." }, { status: 400 });
  }

  const { email } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerifiedAt: true, isFrozen: true },
  });
  if (!user || !user.emailVerifiedAt || user.isFrozen) {
    return NextResponse.json({ message: GENERIC_MESSAGE }, { status: 202 });
  }

  const previous = await prisma.accountChallenge.findUnique({
    where: { userId_type: { userId: user.id, type: "PASSWORD_RESET" } },
    select: { sentAt: true },
  });
  const resendCutoff = new Date(Date.now() - 60_000);
  if (previous && previous.sentAt > resendCutoff) {
    return NextResponse.json({ message: GENERIC_MESSAGE }, { status: 202 });
  }

  const { code, codeHash } = createVerificationCode(email);
  const sentAt = new Date();
  const challenge = await prisma.accountChallenge.upsert({
    where: { userId_type: { userId: user.id, type: "PASSWORD_RESET" } },
    create: {
      userId: user.id,
      type: "PASSWORD_RESET",
      codeHash,
      expiresAt: new Date(sentAt.getTime() + 30 * 60_000),
      attempts: 0,
      sentAt,
    },
    update: {
      targetEmail: null,
      codeHash,
      expiresAt: new Date(sentAt.getTime() + 30 * 60_000),
      attempts: 0,
      sentAt,
    },
  });

  try {
    await sendPasswordResetCode(email, code);
  } catch {
    await prisma.accountChallenge.deleteMany({ where: { id: challenge.id, codeHash } });
    console.error("[Password reset] Unable to send reset email.");
  }

  return NextResponse.json({ message: GENERIC_MESSAGE }, { status: 202 });
}
