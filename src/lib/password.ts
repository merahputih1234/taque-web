import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const derivedKey = await deriveKey(password, salt);
  return `${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [saltHex, keyHex, ...extra] = storedHash.split(":");
  if (extra.length || !/^[a-f0-9]{32}$/i.test(saltHex) || !/^[a-f0-9]{128}$/i.test(keyHex)) return false;
  const expectedKey = Buffer.from(keyHex, "hex");
  const actualKey = await deriveKey(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(actualKey, expectedKey);
}

export async function authenticateEmailPassword(rawEmail: string, password: string) {
  if (password.length < 8 || password.length > 128) return null;
  const email = rawEmail.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (user?.isFrozen || !user?.emailVerifiedAt || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) return null;
  return { id: user.id, email, name: user.name };
}
