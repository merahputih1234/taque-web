import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  const photo = await prisma.profilePhoto.findUnique({
    where: { userId: user.id },
    select: { data: true, mimeType: true },
  });
  if (!photo) return NextResponse.json({ error: "Foto profil belum diatur." }, { status: 404 });

  return new Response(Buffer.from(photo.data), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": photo.mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_PHOTO_SIZE + 64 * 1024) {
    return NextResponse.json({ error: "Ukuran foto maksimal 2 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Format unggahan foto tidak valid." }, { status: 400 });
  }

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Pilih foto profil terlebih dahulu." }, { status: 400 });
  }
  if (file.size > MAX_PHOTO_SIZE) {
    return NextResponse.json({ error: "Ukuran foto maksimal 2 MB." }, { status: 413 });
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const mimeType = detectImageType(data);
  if (!mimeType) {
    return NextResponse.json({ error: "Gunakan gambar JPEG, PNG, atau WebP." }, { status: 415 });
  }

  await prisma.profilePhoto.upsert({
    where: { userId: user.id },
    create: { userId: user.id, data, mimeType },
    update: { data, mimeType },
  });

  return NextResponse.json({ message: "Foto profilmu sudah diperbarui." });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  await prisma.profilePhoto.deleteMany({ where: { userId: user.id } });
  return NextResponse.json({ message: "Foto profilmu sudah dihapus." });
}

function detectImageType(data: Uint8Array) {
  if (
    data.length >= 8
    && data[0] === 0x89
    && data[1] === 0x50
    && data[2] === 0x4e
    && data[3] === 0x47
    && data[4] === 0x0d
    && data[5] === 0x0a
    && data[6] === 0x1a
    && data[7] === 0x0a
  ) {
    return "image/png";
  }
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    data.length >= 12
    && String.fromCharCode(...data.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...data.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}
