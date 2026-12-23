import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAccount } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import {
  ANNOUNCEMENT_MESSAGE_MAX,
  ANNOUNCEMENT_TITLE_MAX,
  BUILT_IN_ANNOUNCEMENT_TEMPLATES,
  type AnnouncementTemplate,
} from "@/lib/whatsapp-templates";

const MAX_SAVED_TEMPLATES = 50;

const TemplateSchema = z.object({
  title: z.string().trim().min(1).max(ANNOUNCEMENT_TITLE_MAX),
  message: z.string().trim().min(1).max(ANNOUNCEMENT_MESSAGE_MAX),
}).strict();

function toTemplate(item: { id: string; title: string; message: string }): AnnouncementTemplate {
  return { id: item.id, title: item.title, message: item.message, builtIn: false };
}

export async function GET() {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }
  const saved = await prisma.whatsAppAnnouncementTemplate.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, message: true },
  });
  return NextResponse.json({ templates: [...saved.map(toTemplate), ...BUILT_IN_ANNOUNCEMENT_TEMPLATES] });
}

export async function POST(request: NextRequest) {
  if (!(await getAdminAccount())) {
    return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  }
  const parsed = TemplateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: `Isi judul (maks. ${ANNOUNCEMENT_TITLE_MAX} karakter) dan pesan template.` }, { status: 400 });
  }
  const count = await prisma.whatsAppAnnouncementTemplate.count();
  if (count >= MAX_SAVED_TEMPLATES) {
    return NextResponse.json({ error: `Maksimal ${MAX_SAVED_TEMPLATES} template tersimpan. Hapus yang tidak dipakai dulu.` }, { status: 409 });
  }
  const template = await prisma.whatsAppAnnouncementTemplate.create({
    data: parsed.data,
    select: { id: true, title: true, message: true },
  });
  return NextResponse.json({ template: toTemplate(template) }, { status: 201 });
}
