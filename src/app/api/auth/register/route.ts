import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { findAccountByEmail } from "@/lib/accounts";
import { isEmailVerificationConfigured, sendVerificationEmail } from "@/lib/email-verification";
import { createVerificationCode } from "@/lib/verification-code";

const RegistrationSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});

const GENERIC_SUCCESS_MESSAGE = "Jika email dapat didaftarkan, kode verifikasi akan dikirim.";

export async function POST(request: NextRequest) {
  if (!isEmailVerificationConfigured()) {
    return NextResponse.json({ error: "Pendaftaran email belum aktif. Konfigurasi SMTP dan NEXTAUTH_SECRET diperlukan." }, { status: 503 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = RegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Masukkan alamat email yang valid." }, { status: 400 });
  }

  const { email } = parsed.data;
  const existingUser = await findAccountByEmail(email);
  if (existingUser?.emailVerifiedAt || existingUser?.googleEmail) {
    return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE });
  }

  const recentRequestCutoff = new Date(Date.now() - 60_000);
  if (existingUser?.emailVerificationSentAt && existingUser.emailVerificationSentAt > recentRequestCutoff) {
    return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE });
  }

  const verification = createVerificationCode(email);
  const expiresAt = new Date(Date.now() + 30 * 60_000);
  const user = existingUser ?? await prisma.user.create({
    data: { email, name: "Pengguna TaQue" },
  });
  const claim = await prisma.user.updateMany({
    where: {
      id: user.id,
      emailVerifiedAt: null,
      googleEmail: null,
      OR: [
        { emailVerificationSentAt: null },
        { emailVerificationSentAt: { lte: recentRequestCutoff } },
      ],
    },
    data: {
      email,
      emailVerificationTokenHash: verification.codeHash,
      emailVerificationExpiresAt: expiresAt,
      emailVerificationSentAt: new Date(),
      emailVerificationAttempts: 0,
    },
  });
  if (!claim.count) return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE });

  try {
    await sendVerificationEmail(email, verification.code);
  } catch {
    await prisma.user.updateMany({
      where: { id: user.id, emailVerificationTokenHash: verification.codeHash },
      data: {
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        emailVerificationSentAt: null,
        emailVerificationAttempts: 0,
      },
    });
    return NextResponse.json({ error: "Email verifikasi gagal dikirim. Periksa konfigurasi SMTP lalu coba lagi." }, { status: 502 });
  }

  return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE }, { status: 202 });
}
