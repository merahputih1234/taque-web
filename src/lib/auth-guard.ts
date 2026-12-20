import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth-options";
import { findAccountByEmail } from "@/lib/accounts";
import { isAdminEmail } from "@/lib/admin";

export async function isUserAuthorized() {
  return Boolean(await getCurrentUser());
}

export async function getAuthenticatedUser() {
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
