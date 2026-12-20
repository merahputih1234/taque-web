import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminAccount, isAdminEmail } from "@/lib/admin";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const UpdateUserSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()).optional(),
  name: z.string().trim().min(1).max(80),
  jobTitle: z.string().trim().max(80),
  phoneWa: z.string().trim().max(32),
  isFrozen: z.boolean(),
  password: z.string().min(8).max(128).optional(),
}).strict();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  const { id } = await context.params;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = UpdateUserSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali nama, pekerjaan, nomor WhatsApp, dan status akun." }, { status: 400 });
  }

  const currentUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, googleEmail: true },
  });
  if (!currentUser) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  const isPrimaryAdmin = isAdminEmail(currentUser.email) || isAdminEmail(currentUser.googleEmail);
  if (isPrimaryAdmin && (parsed.data.isFrozen || (parsed.data.email && parsed.data.email !== currentUser.email))) {
    return NextResponse.json({ error: "Status dan email admin utama tidak dapat diubah dari panel." }, { status: 409 });
  }

  if (parsed.data.email && parsed.data.email !== currentUser.email) {
    if (isAdminEmail(parsed.data.email)) {
      return NextResponse.json({ error: "Email admin utama tidak dapat digunakan oleh akun lain." }, { status: 409 });
    }
    const conflictingAccount = await prisma.user.findFirst({
      where: {
        id: { not: currentUser.id },
        OR: [{ email: parsed.data.email }, { googleEmail: parsed.data.email }],
      },
      select: { id: true },
    });
    if (conflictingAccount) {
      return NextResponse.json({ error: "Email sudah digunakan akun lain." }, { status: 409 });
    }
  }

  const passwordHash = parsed.data.password ? await hashPassword(parsed.data.password) : undefined;
  try {
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(parsed.data.email ? { email: parsed.data.email } : {}),
        name: parsed.data.name,
        jobTitle: parsed.data.jobTitle || null,
        phoneWa: parsed.data.phoneWa || null,
        isFrozen: parsed.data.isFrozen,
        frozenAt: parsed.data.isFrozen ? new Date() : null,
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        email: true,
        googleEmail: true,
        name: true,
        jobTitle: true,
        phoneWa: true,
        isFrozen: true,
        frozenAt: true,
        onboardingCompleted: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      user: {
        ...user,
        isPrimaryAdmin: isAdminEmail(user.email) || isAdminEmail(user.googleEmail),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Email sudah digunakan akun lain." }, { status: 409 });
    }
    throw error;
  }
}
