import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { isAdminEmail } from "@/lib/admin";
import { createVerificationCode } from "@/lib/verification-code";
import { isEmailVerificationConfigured, sendEmailChangeCode } from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";

const EmailSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  if (isAdminEmail(user.email) || isAdminEmail(user.googleEmail)) {
    return NextResponse.json({ error: "Email akun admin utama tidak dapat diubah." }, { status: 409 });
  }
  if (!isEmailVerificationConfigured()) {
    return NextResponse.json({ error: "Perubahan email belum aktif. Periksa konfigurasi SMTP." }, { status: 503 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = EmailSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Masukkan alamat email baru yang valid." }, { status: 400 });
  }
  const { email } = parsed.data;
  if (email === user.email) {
    return NextResponse.json({ error: "Alamat itu sudah menjadi email akunmu." }, { status: 409 });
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

  const previous = await prisma.accountChallenge.findUnique({
    where: { userId_type: { userId: user.id, type: "EMAIL_CHANGE" } },
    select: { sentAt: true },
  });
  const resendCutoff = new Date(Date.now() - 60_000);
  if (previous && previous.sentAt > resendCutoff) {
    return NextResponse.json({ error: "Tunggu satu menit sebelum meminta kode perubahan email lagi." }, { status: 429 });
  }

  const { code, codeHash } = createVerificationCode(email);
  const sentAt = new Date();
  const challenge = await prisma.accountChallenge.upsert({
    where: { userId_type: { userId: user.id, type: "EMAIL_CHANGE" } },
    create: {
      userId: user.id,
      type: "EMAIL_CHANGE",
      targetEmail: email,
      codeHash,
      expiresAt: new Date(sentAt.getTime() + 30 * 60_000),
      attempts: 0,
      sentAt,
    },
    update: {
      targetEmail: email,
      codeHash,
      expiresAt: new Date(sentAt.getTime() + 30 * 60_000),
      attempts: 0,
      sentAt,
    },
  });

  try {
    await sendEmailChangeCode(email, code);
  } catch {
    await prisma.accountChallenge.deleteMany({ where: { id: challenge.id, codeHash } });
    return NextResponse.json({ error: "Kode perubahan email gagal dikirim. Periksa konfigurasi SMTP." }, { status: 502 });
  }

  return NextResponse.json({ message: "Cek email barumu untuk kode konfirmasi." }, { status: 202 });
}
