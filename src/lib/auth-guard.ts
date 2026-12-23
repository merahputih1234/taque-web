import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth-options";
import { findAccountByEmail } from "@/lib/accounts";
import { isAdminEmail } from "@/lib/admin";
import { findUserByMobileToken } from "@/lib/mobile-session";
import { readBearer } from "@/lib/mobile-token";

export async function isUserAuthorized() {
  return Boolean(await getCurrentUser());
}

export async function getAuthenticatedUser() {
  // The Android app signs in with a token; a request that carries one never falls back to the cookie.
  const bearer = readBearer((await headers()).get("authorization"));
  if (bearer) return findUserByMobileToken(bearer);

  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return null;

  const user = await findAccountByEmail(email);
  return user && !user.isFrozen ? user : null;
}

export async function getCurrentUser() {
  const user = await getAuthenticatedUser();
  return user && (
    user.onboardingCompleted
    || isAdminEmail(user.email)
    || isAdminEmail(user.googleEmail)
  ) ? user : null;
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Masuk dan selesaikan kuesioner akun untuk melanjutkan." },
    { status: 401 },
  );
}
