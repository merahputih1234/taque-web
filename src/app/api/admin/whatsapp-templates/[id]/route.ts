import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { ANNOUNCEMENT_MESSAGE_MAX, ANNOUNCEMENT_TITLE_MAX } from "@/lib/whatsapp-templates";

const UpdateSchema = z.object({
  title: z.string().trim().min(1).max(ANNOUNCEMENT_TITLE_MAX).optional(),
  message: z.string().trim().min(1).max(ANNOUNCEMENT_MESSAGE_MAX).optional(),
}).strict().refine((body) => body.title !== undefined || body.message !== undefined, "Tidak ada perubahan.");

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }
  const parsed = UpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Judul atau pesan template tidak valid." }, { status: 400 });
  }
  const { id } = await params;
  const result = await prisma.whatsAppAnnouncementTemplate.updateMany({ where: { id }, data: parsed.data });
  if (!result.count) return NextResponse.json({ error: "Template tidak ditemukan." }, { status: 404 });
  const template = await prisma.whatsAppAnnouncementTemplate.findUniqueOrThrow({
    where: { id },
    select: { id: true, title: true, message: true },
  });
  return NextResponse.json({ template: { ...template, builtIn: false } });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }
  const { id } = await params;
  const result = await prisma.whatsAppAnnouncementTemplate.deleteMany({ where: { id } });
  if (!result.count) return NextResponse.json({ error: "Template tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
