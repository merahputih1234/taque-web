import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createMobileSession } from "@/lib/mobile-session";
import { createRateLimiter } from "@/lib/rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const ipLimiter = createRateLimiter({ limit: 10, windowMs: WINDOW_MS });
const emailLimiter = createRateLimiter({ limit: 5, windowMs: WINDOW_MS });

export const tooManyAttempts = () =>
  NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." }, { status: 429 });

/** nginx puts the visitor's address first in x-forwarded-for. */
export function allowAttempt(request: NextRequest, email?: string) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!ipLimiter.hit(ip)) return false;
  return email ? emailLimiter.hit(email.trim().toLowerCase()) : true;
}

/** Issues an app token for the user and returns what the app keeps after signing in. */
export async function mobileAuthResponse(userId: string, deviceName = "") {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, name: true, email: true, googleEmail: true, onboardingCompleted: true },
  });
  const session = await createMobileSession(user.id, deviceName);
  return NextResponse.json({
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
    user: { id: user.id, name: user.name, email: user.email ?? user.googleEmail, onboardingCompleted: user.onboardingCompleted },
  });
}
