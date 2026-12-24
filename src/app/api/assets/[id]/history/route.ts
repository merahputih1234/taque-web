import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { listAssetHistory } from "@/lib/asset-accounting";
import { prisma } from "@/lib/prisma";

/** The newest rows of one asset, each saying whether it can be edited. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const { id } = await params;
  const items = await listAssetHistory(prisma, user.id, id);
  if (!items) return NextResponse.json({ error: "Aset tidak ditemukan." }, { status: 404 });
  return NextResponse.json(items);
}
