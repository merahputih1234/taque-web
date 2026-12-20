import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount } from "@/lib/admin";
import { getSiteContent } from "@/lib/site-content";
import { prisma } from "@/lib/prisma";

const SiteContentSchema = z.object({
  dashboardTitle: z.string().trim().min(1).max(100),
  dashboardSubtitle: z.string().trim().max(200),
  announcementTitle: z.string().trim().min(1).max(80),
  announcementBody: z.string().trim().max(2000),
  announcementEnabled: z.boolean(),
}).strict();

export async function GET() {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }
  return NextResponse.json({ content: await getSiteContent() });
}

export async function PATCH(request: NextRequest) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = SiteContentSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Isi pengumuman tidak valid." }, { status: 400 });
  }

  const content = await prisma.siteContent.upsert({
    where: { id: "global" },
    create: { id: "global", ...parsed.data },
    update: parsed.data,
    select: {
      dashboardTitle: true,
      dashboardSubtitle: true,
      announcementTitle: true,
      announcementBody: true,
      announcementEnabled: true,
    },
  });
  return NextResponse.json({ content });
}
