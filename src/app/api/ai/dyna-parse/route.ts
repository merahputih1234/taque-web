import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseDynaMessage } from "@/lib/dyna";
import { friendlyDynaError, isTransientDynaError, withRetry } from "@/lib/dyna-errors";
import { isWalletTransferQuestion, walletTransferDirection, walletTransferGuidance } from "@/lib/dyna-intent";
import { consumeDynaDailyQuota, DYNA_DAILY_LIMIT, getDynaDailyQuota, refundDynaDailyQuota } from "@/lib/dyna-quota";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";
import { isAssetSummaryQuestion, formatAssetSummary } from "@/lib/asset-summary";
import { prisma } from "@/lib/prisma";

// history is optional: older app versions send only the message.
const RequestSchema = z.object({
  message: z.string().trim().min(2).max(500),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1000) })).max(12).optional(),
});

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

    if (isWalletTransferQuestion(body.message)) {
      return NextResponse.json({
        kind: "finance_question",
        answer: walletTransferGuidance(walletTransferDirection(body.message)),
        ...quota,
      });
    }

    const result = await withRetry(() => parseDynaMessage(body.message, body.history ?? []), {
      attempts: 2,
      delayMs: 800,
      isRetryable: isTransientDynaError,
    });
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
    console.error("[dyna-parse] failed:", error instanceof Error ? error.message : error);
    const refreshed = await refundDynaDailyQuota(user.id);
    return NextResponse.json({ error: friendlyDynaError(error), ...refreshed }, { status: 502 });
  }
}
