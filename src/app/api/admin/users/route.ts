import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount, isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 20;
const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  query: z.string().trim().max(100).default(""),
});

export async function GET(request: NextRequest) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  if (request.nextUrl.searchParams.get("recipientIds") === "whatsapp") {
    const eligibleWhere = {
      phoneWa: { not: null },
      onboardingCompleted: true,
      isFrozen: false,
    };
    const [eligibleCount, eligibleUsers] = await Promise.all([
      prisma.user.count({ where: eligibleWhere }),
      prisma.user.findMany({
        where: eligibleWhere,
        orderBy: { createdAt: "desc" },
        take: 101,
        select: { id: true },
      }),
    ]);

    return NextResponse.json({
      recipientIds: eligibleUsers.map((user) => user.id),
      total: eligibleCount,
    });
  }

  const parsed = QuerySchema.safeParse({
    page: request.nextUrl.searchParams.get("page") ?? undefined,
    query: request.nextUrl.searchParams.get("q") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Filter akun tidak valid." }, { status: 400 });
  }

  const { page, query } = parsed.data;
  const where = query
    ? {
      OR: [
        { name: { contains: query, mode: "insensitive" as const } },
        { email: { contains: query, mode: "insensitive" as const } },
        { googleEmail: { contains: query, mode: "insensitive" as const } },
      ],
    }
    : {};
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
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
    }),
  ]);

  return NextResponse.json({
    users: users.map((user) => ({
      ...user,
      isPrimaryAdmin: isAdminEmail(user.email) || isAdminEmail(user.googleEmail),
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  });
}
