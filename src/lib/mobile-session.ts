import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MOBILE_SESSION_DAYS, generateToken, hashToken, sessionDecision } from "@/lib/mobile-token";

const sessionLengthMs = MOBILE_SESSION_DAYS * 24 * 60 * 60 * 1000;

export async function createMobileSession(userId: string, deviceName: string) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + sessionLengthMs);
  await prisma.mobileSession.create({
    data: { userId, tokenHash: hashToken(token), deviceName: deviceName.slice(0, 80), expiresAt },
  });
  return { token, expiresAt };
}

/** The user behind an app token, or null when it is unknown, expired or the account is frozen. */
export async function findUserByMobileToken(token: string, now = new Date()): Promise<User | null> {
  return (await findMobileSession(token, now))?.user ?? null;
}

/** The app session behind a token, with its user; null like findUserByMobileToken. */
export async function findMobileSession(token: string, now = new Date()): Promise<{ id: string; user: User } | null> {
  const session = await prisma.mobileSession.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  const decision = sessionDecision(
    session ? { expiresAt: session.expiresAt, lastUsedAt: session.lastUsedAt, userFrozen: session.user.isFrozen } : null,
    now,
  );
  if (decision === "reject" || !session) return null;
  if (decision === "accept-and-touch") {
    await prisma.mobileSession.update({
      where: { id: session.id },
      data: { lastUsedAt: now, expiresAt: new Date(now.getTime() + sessionLengthMs) },
    });
  }
  return { id: session.id, user: session.user };
}

export async function deleteMobileSession(token: string) {
  await prisma.mobileSession.deleteMany({ where: { tokenHash: hashToken(token) } });
}
