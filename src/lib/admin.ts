import "server-only";
import { getServerSession } from "next-auth";
import { io } from "next/cache";
import { headers } from "next/headers";
import { authOptions } from "@/lib/auth-options";
import { findAccountByEmail } from "@/lib/accounts";
import { chooseAdmin } from "@/lib/admin-access";
import { findUserByMobileToken } from "@/lib/mobile-session";
import { readBearer } from "@/lib/mobile-token";

export function isAdminEmail(email?: string | null) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(adminEmail && email?.trim().toLowerCase() === adminEmail);
}

export async function getAdminAccount() {
  // The Android app sends its token; only the admin email's own, unfrozen token is accepted.
  const bearer = readBearer((await headers()).get("authorization"));
  if (bearer) {
    const bearerUser = await findUserByMobileToken(bearer);
    return chooseAdmin({ hasBearer: true, bearerUser, cookieUser: null }, process.env.ADMIN_EMAIL);
  }

  // next-auth draws a random CSRF token when the browser sends none, which must not happen while Next pre-renders.
  await io();
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email || !isAdminEmail(email)) return null;

  const user = await findAccountByEmail(email);
  return user && !user.isFrozen ? user : null;
}
