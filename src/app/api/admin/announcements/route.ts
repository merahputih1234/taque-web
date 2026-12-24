import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminAccount } from "@/lib/admin";
import { listAnnouncements, sendAnnouncement } from "@/lib/notices";

const NewAnnouncement = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(80, "Judul maksimal 80 karakter."),
  body: z.string().trim().min(5, "Isi pengumuman minimal 5 karakter.").max(1000, "Isi pengumuman maksimal 1.000 karakter."),
});

const forbidden = () => NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });

export async function GET() {
  if (!(await getAdminAccount())) return forbidden();
  return NextResponse.json({ announcements: await listAnnouncements() });
}

/** Sends to every unfrozen account: their Notifikasi tab and their phones. */
export async function POST(request: NextRequest) {
  const admin = await getAdminAccount();
  if (!admin) return forbidden();
  const parsed = NewAnnouncement.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Pengumuman tidak valid." }, { status: 400 });
  const { announcement, phones } = await sendAnnouncement({ ...parsed.data, createdBy: admin.email ?? admin.googleEmail ?? "admin" });
  return NextResponse.json({ id: announcement.id, sentTo: announcement.sentTo, phones }, { status: 201 });
}
