import { NextResponse } from "next/server";
import { getAdminAccount } from "@/lib/admin";
import { deleteAnnouncement } from "@/lib/notices";

/** Removes the announcement from every user's Notifikasi tab. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminAccount())) return NextResponse.json({ error: "Akses khusus admin." }, { status: 403 });
  const { id } = await params;
  if (!(await deleteAnnouncement(id))) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
