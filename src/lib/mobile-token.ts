import { createHash, randomBytes } from "node:crypto";

/** How long an app sign-in lasts; extended every time the app is used. */
export const MOBILE_SESSION_DAYS = 90;
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only this hash is stored, so a leaked database cannot be used to sign in. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readBearer(header: string | null): string | null {
  const match = /^bearer\s+(.+)$/i.exec(header?.trim() ?? "");
  return match?.[1].trim() || null;
}

type SessionState = { expiresAt: Date; lastUsedAt: Date; userFrozen: boolean };

/** Writes back at most once an hour, so every API call does not update the row. */
export function sessionDecision(session: SessionState | null, now: Date): "reject" | "accept" | "accept-and-touch" {
  if (!session || session.userFrozen || session.expiresAt <= now) return "reject";
  return now.getTime() - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS ? "accept-and-touch" : "accept";
}
