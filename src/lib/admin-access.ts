type AdminCandidate = { email: string | null; googleEmail?: string | null; isFrozen: boolean };

function isAdmin(user: AdminCandidate | null, adminEmail: string | undefined) {
  const wanted = adminEmail?.trim().toLowerCase();
  if (!wanted || !user || user.isFrozen) return false;
  // Like the web's cookie path, the admin may be the account's own email or its Google email.
  return [user.email, user.googleEmail].some((email) => email?.trim().toLowerCase() === wanted);
}

/**
 * Who may use the admin routes. A request with an app token is judged by that token's user only and
 * never falls back to the browser cookie; without a token the cookie session decides, as before.
 */
export function chooseAdmin<U extends AdminCandidate>(
  input: { hasBearer: boolean; bearerUser: U | null; cookieUser: U | null },
  adminEmail: string | undefined,
): U | null {
  const candidate = input.hasBearer ? input.bearerUser : input.cookieUser;
  return isAdmin(candidate, adminEmail) ? candidate : null;
}
