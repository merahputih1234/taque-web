import "server-only";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { findAccountByEmail } from "@/lib/accounts";

export const ADMIN_EMAIL = "merahputih12305@gmail.com";

export function isAdminEmail(email?: string | null) {
  return email?.trim().toLowerCase() === ADMIN_EMAIL;
}

export async function getAdminAccount() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email || !isAdminEmail(email)) return null;

  const user = await findAccountByEmail(email);
  return user && !user.isFrozen ? user : null;
}
