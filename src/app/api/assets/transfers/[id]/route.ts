import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { AssetEntryError, deleteAssetEntry, editAssetEntry } from "@/lib/asset-accounting";
import { prisma } from "@/lib/prisma";

const PatchSchema = z.object({
  amount: z.number().positive().multipleOf(0.01).max(9999999999999.99).optional(),
  date: z.string().datetime().or(z.string().date()).optional(),
  description: z.string().trim().max(200).optional(),
  category: z.string().trim().min(1).max(60).optional(),
});

function errorResponse(error: unknown, fallback: string) {
  if (error instanceof AssetEntryError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return NextResponse.json({ error: "Saldo baru saja berubah. Muat ulang lalu coba lagi." }, { status: 409 });
  }
  if (error instanceof z.ZodError) return NextResponse.json({ error: "Data perubahan belum lengkap." }, { status: 400 });
  return NextResponse.json({ error: error instanceof Error ? error.message : fallback }, { status: 400 });
}

/** Edit one row of an asset's history; the linked wallet row or the other leg follows. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = PatchSchema.parse(await request.json());
    const { id } = await params;
    await prisma.$transaction((tx) => editAssetEntry(tx, user.id, { transferId: id }, body), { isolationLevel: "Serializable" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Perubahan belum tersimpan.");
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const { id } = await params;
    await prisma.$transaction((tx) => deleteAssetEntry(tx, user.id, { transferId: id }), { isolationLevel: "Serializable" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Catatan belum bisa dihapus.");
  }
}
