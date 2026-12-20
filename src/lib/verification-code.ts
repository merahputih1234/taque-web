import { createHmac, randomInt } from "node:crypto";

export function createVerificationCode(email: string) {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  return { code, codeHash: hashVerificationCode(email, code) };
}

export function hashVerificationCode(email: string, code: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET diperlukan untuk verifikasi email.");
  return createHmac("sha256", secret).update(`${email}:${code}`).digest("hex");
}
