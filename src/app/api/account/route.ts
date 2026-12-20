import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const DeleteAccountSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  confirmation: z.literal("HAPUS"),
  password: z.string().min(8).max(128).optional(),
}).strict();

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = DeleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Masukkan email akun dan kata konfirmasi HAPUS." }, { status: 400 });
  }

  const accountEmail = (user.email ?? user.googleEmail)?.trim().toLowerCase();
  if (!accountEmail || parsed.data.email !== accountEmail) {
    return NextResponse.json({ error: "Email konfirmasi tidak sesuai dengan akun." }, { status: 400 });
  }
  if (user.passwordHash) {
    if (!parsed.data.password || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: "Kata sandi saat ini tidak sesuai." }, { status: 400 });
    }
  }

  await prisma.user.delete({ where: { id: user.id } });
  return NextResponse.json({ message: "Akun dan semua datanya sudah dihapus." });
}
