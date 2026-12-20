import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

const AssetSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.enum(["DEPOSIT", "INVESTMENT", "GOLD", "OTHER"]).default("OTHER"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const assets = await prisma.asset.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: "desc" }],
      include: { transfers: { orderBy: { createdAt: "desc" }, take: 5 } },
    });
    return NextResponse.json(assets.map((asset) => ({
      ...asset,
      balance: Number(asset.balance),
      transfers: asset.transfers.map((transfer) => ({ ...transfer, amount: Number(transfer.amount) })),
    })));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat aset." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = AssetSchema.parse(await request.json());
    const asset = await prisma.asset.create({ data: { userId: user.id, ...body } });
    return NextResponse.json({ ...asset, balance: Number(asset.balance) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menambahkan aset." }, { status: 400 });
  }
}
