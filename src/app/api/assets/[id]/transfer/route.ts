import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { transferAssetWithWallet } from "@/lib/asset-accounting";

const TransferSchema = z.object({
  type: z.enum(["DEPOSIT", "WITHDRAW"]),
  amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
  date: z.string().datetime().or(z.string().date()).optional(),
  notes: z.string().trim().max(200).optional(),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = TransferSchema.parse(await request.json());
    const { id } = await params;
    const result = await prisma.$transaction(
      (tx) => transferAssetWithWallet(tx, user.id, { assetId: id, ...body }),
      { isolationLevel: "Serializable" },
    );
    if (!result) return NextResponse.json({ error: "Aset tidak ditemukan." }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2034") {
      return NextResponse.json({ error: "Saldo baru saja berubah. Muat ulang lalu coba lagi." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memindahkan dana." }, { status: 400 });
  }
}
