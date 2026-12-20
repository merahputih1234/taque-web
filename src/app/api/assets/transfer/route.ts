import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { transferBetweenAssets } from "@/lib/asset-accounting";
import { prisma } from "@/lib/prisma";

const TransferSchema = z.object({
  fromAssetId: z.string().min(1),
  toAssetId: z.string().min(1),
  amount: z.number().positive().multipleOf(0.01).max(9999999999999.99),
  date: z.string().datetime().or(z.string().date()).optional(),
  notes: z.string().trim().max(200).optional(),
});

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  try {
    const body = TransferSchema.parse(await request.json());
    const result = await prisma.$transaction(
      (tx) => transferBetweenAssets(tx, user.id, body),
      { isolationLevel: "Serializable" },
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Saldo berubah. Muat ulang lalu coba lagi." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Transfer antar aset gagal." }, { status: 400 });
  }
}
