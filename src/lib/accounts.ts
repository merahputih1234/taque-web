import { prisma } from "@/lib/prisma";

export async function linkGoogleAccount(rawEmail: string, displayName?: string | null) {
  const email = rawEmail.trim().toLowerCase();
  const existingGoogleAccount = await prisma.user.findUnique({ where: { googleEmail: email } });
  if (existingGoogleAccount) {
    return prisma.user.update({
      where: { id: existingGoogleAccount.id },
      data: {
        ...(existingGoogleAccount.email ? {} : { email }),
        emailVerifiedAt: existingGoogleAccount.emailVerifiedAt ?? new Date(),
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        emailVerificationSentAt: null,
      },
    });
  }

  const existingEmailAccount = await prisma.user.findUnique({ where: { email } });
  if (existingEmailAccount) {
    return prisma.user.update({
      where: { id: existingEmailAccount.id },
      data: {
        googleEmail: email,
        emailVerifiedAt: existingEmailAccount.emailVerifiedAt ?? new Date(),
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        emailVerificationSentAt: null,
      },
    });
  }

  const legacyOwnerEmail = process.env.GOOGLE_ALLOWED_EMAIL?.trim().toLowerCase();
  if (email === legacyOwnerEmail) {
    const legacyUser = await prisma.user.findFirst({
      where: { email: null, googleEmail: null },
      orderBy: { createdAt: "asc" },
    });
    if (legacyUser) {
      const claimed = await prisma.user.updateMany({
        where: { id: legacyUser.id, email: null, googleEmail: null },
        data: { email, googleEmail: email, emailVerifiedAt: new Date() },
      });
      if (claimed.count) {
        return prisma.user.findUniqueOrThrow({ where: { id: legacyUser.id } });
      }
    }
  }

  return prisma.user.upsert({
    where: { googleEmail: email },
    update: {},
    create: {
      email,
      googleEmail: email,
      emailVerifiedAt: new Date(),
      name: displayName?.trim() || "Pengguna TaQue",
    },
  });
}

export async function findAccountByEmail(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  const googleAccount = await prisma.user.findUnique({ where: { googleEmail: email } });
  if (googleAccount) return googleAccount;
  return prisma.user.findUnique({ where: { email } });
}
