import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseDynaMessage } from "@/lib/dyna";
import { consumeDynaDailyQuota, DYNA_DAILY_LIMIT, getDynaDailyQuota } from "@/lib/dyna-quota";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { isAssetSummaryQuestion, formatAssetSummary } from "@/lib/asset-summary";
import { prisma } from "@/lib/prisma";

const RequestSchema = z.object({ message: z.string().trim().min(2).max(500) });

function isFinanceResetRequest(message: string) {
  const normalized = message.normalize("NFKC").trim().toLocaleLowerCase("id-ID").replace(/[.!?]+$/, "");
  return /^(?:(?:tolong|bisa)\s+)?(?:reset|mulai ulang)\s+(?:(?:semua|seluruh)\s+)?(?:data\s+)?keuangan(?:\s+saya)?$/.test(normalized)
    || /^hapus\s+(?:(?:semua|seluruh)\s+)?data keuangan(?:\s+saya)?$/.test(normalized);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  return NextResponse.json(await getDynaDailyQuota(user.id), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await request.json());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Dyna gagal membaca pesan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { allowed, quota } = await consumeDynaDailyQuota(user.id);
  if (!allowed) {
    return NextResponse.json(
      { error: `Jatah ${DYNA_DAILY_LIMIT} chat Dyna hari ini sudah habis. Coba lagi besok, ya.`, ...quota },
      { status: 429 },
    );
  }

  try {
    if (isFinanceResetRequest(body.message)) {
      return NextResponse.json({
        kind: "reset_confirmation",
        answer: "Aku bisa menghapus catatan transaksi, target tabungan, utang/piutang, dan anggaran. Akun serta profil tetap ada. Penghapusan ini tidak bisa dibatalkan; lanjutkan hanya jika kamu yakin.",
        ...quota,
      });
    }

    if (isAssetSummaryQuestion(body.message)) {
      const assets = await prisma.asset.findMany({
        where: { userId: user.id, category: { in: ["BANK_ACCOUNT", "EWALLET"] } },
        orderBy: { createdAt: "desc" },
        select: { name: true, category: true, providerCode: true, balance: true },
      });
      return NextResponse.json({
        kind: "finance_question",
        answer: formatAssetSummary(assets.map((asset) => ({ ...asset, balance: Number(asset.balance) }))),
        ...quota,
      });
    }

    const result = await parseDynaMessage(body.message);
    if (result.kind === "off_topic") {
      return NextResponse.json(
        {
          error: "Aku belum bisa membantu permintaan itu. Aku bisa bantu catatan keuangan, pertanyaan umum yang aman, atau cara memakai TaQue.",
          ...quota,
        },
        { status: 422 },
      );
    }
    if (result.kind === "finance_question" || result.kind === "general_question") {
      return NextResponse.json({ kind: result.kind, answer: result.answer, ...quota });
    }
    return NextResponse.json({ kind: result.kind, ...result.transaction, ...quota });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Dyna gagal membaca pesan.";
    return NextResponse.json({ error: message, ...quota }, { status: 502 });
  }
}
