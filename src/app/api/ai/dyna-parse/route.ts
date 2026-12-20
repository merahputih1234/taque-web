import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseDynaMessage } from "@/lib/dyna";
import { consumeDynaDailyQuota, DYNA_DAILY_LIMIT, getDynaDailyQuota } from "@/lib/dyna-quota";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-guard";

const RequestSchema = z.object({ message: z.string().trim().min(2).max(500) });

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
    const result = await parseDynaMessage(body.message);
    if (result.kind === "off_topic") {
      return NextResponse.json(
        {
          error: "Maaf, aku hanya bisa membantu urusan keuangan seperti pemasukan, pengeluaran, tabungan, budget, atau utang.",
          ...quota,
        },
        { status: 422 },
      );
    }
    if (result.kind === "finance_question") {
      return NextResponse.json({ kind: result.kind, answer: result.answer, ...quota });
    }
    return NextResponse.json({ kind: result.kind, ...result.transaction, ...quota });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Dyna gagal membaca pesan.";
    return NextResponse.json({ error: message, ...quota }, { status: 502 });
  }
}
