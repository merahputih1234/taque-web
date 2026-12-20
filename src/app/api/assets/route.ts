import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { isFinancialProviderCode, type FinancialProviderKind } from "@/lib/financial-providers";

const AssetSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.enum(["BANK_ACCOUNT", "EWALLET", "DEPOSIT", "INVESTMENT", "GOLD", "OTHER"]).default("OTHER"),
  providerCode: z.string().optional(),
  initialBalance: z.number().finite().min(0).max(9999999999999.99).optional(),
}).superRefine((body, context) => {
  if (body.category === "BANK_ACCOUNT" || body.category === "EWALLET") {
    const kind: FinancialProviderKind = body.category === "BANK_ACCOUNT" ? "BANK" : "EWALLET";
    if (!body.providerCode || !isFinancialProviderCode(body.providerCode, kind)) {
      context.addIssue({ code: "custom", path: ["providerCode"], message: "Pilih penyedia rekening yang tersedia." });
    }
    if (body.initialBalance === undefined) {
      context.addIssue({ code: "custom", path: ["initialBalance"], message: "Masukkan saldo awal." });
    }
  } else if (body.providerCode !== undefined || body.initialBalance !== undefined) {
    context.addIssue({ code: "custom", message: "Data penyedia hanya berlaku untuk rekening bank atau e-wallet." });
  }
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
    let providerCode: string | null = null;
    let balance = 0;
    if (body.category === "BANK_ACCOUNT" || body.category === "EWALLET") {
      const kind: FinancialProviderKind = body.category === "BANK_ACCOUNT" ? "BANK" : "EWALLET";
      if (!body.providerCode || !isFinancialProviderCode(body.providerCode, kind) || body.initialBalance === undefined) {
        return NextResponse.json({ error: "Pilih bank atau e-wallet dan masukkan saldo awal." }, { status: 400 });
      }
      providerCode = body.providerCode;
      balance = body.initialBalance;
    }
    const asset = await prisma.asset.create({
      data: {
        userId: user.id,
        name: body.name,
        category: body.category,
        providerCode,
        balance,
      },
    });
    return NextResponse.json({ ...asset, balance: Number(asset.balance) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menambahkan aset." }, { status: 400 });
  }
}
