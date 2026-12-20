import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 20;
const QuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export async function GET(request: NextRequest) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  const parsed = QuerySchema.safeParse({
    page: request.nextUrl.searchParams.get("page") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Halaman masukan tidak valid." }, { status: 400 });
  }

  const { page } = parsed.data;
  const [total, feedback] = await Promise.all([
    prisma.siteFeedback.count(),
    prisma.siteFeedback.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        category: true,
        message: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({ feedback, total, page, pageSize: PAGE_SIZE });
}
