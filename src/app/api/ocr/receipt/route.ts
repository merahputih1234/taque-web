import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { requireServerEnv } from "@/lib/env";
import { z } from "zod";
import { isUserAuthorized, unauthorizedResponse } from "@/lib/auth-guard";

const DraftSchema = z.object({
  merchant: z.string().nullable().default(null),
  transaction_date: z.string().nullable().default(null).transform((value) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
      ? value
      : null;
  }),
  transaction_time: z.string().nullable().default(null).transform((value) => (
    value && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : null
  )),
  subtotal: z.number().nullable().default(null),
  tax: z.number().nullable().default(null),
  discount: z.number().nullable().default(null),
  total: z.number().nullable().default(null),
  suggested_category: z.string().default("Belanja"),
  raw_text: z.string().default(""),
  confidence: z.number().min(0).max(1).default(0),
});

export async function POST(request: NextRequest) {
  if (!(await isUserAuthorized())) return unauthorizedResponse();
  try {
    requireServerEnv(["GEMINI_API_KEY"]);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "File struk wajib dipilih." }, { status: 400 });
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Ukuran file maksimal 5 MB." }, { status: 400 });
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json({ error: "Format file harus JPG, PNG, atau WEBP." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" });
    const prompt = `Kamu OCR kasir Indonesia. Baca struk lalu jawab JSON valid saja, tanpa markdown.
Schema: {"merchant":string|null,"transaction_date":"YYYY-MM-DD"|null,"transaction_time":"HH:mm"|null,"subtotal":number|null,"tax":number|null,"discount":number|null,"total":number|null,"suggested_category":string,"raw_text":string,"confidence":number}
Baca tanggal dan jam transaksi yang tercetak; jangan menebak. Gunakan format 24 jam untuk transaction_time dan null jika tidak terbaca.
Normalisasi Rupiah: 15.000 menjadi 15000, 1.250.500 menjadi 1250500. Jangan gunakan titik sebagai desimal.`;
    const result = await model.generateContent([
      prompt,
      { inlineData: { data: Buffer.from(bytes).toString("base64"), mimeType: file.type } },
    ]);
    const text = result.response.text().replace(/```json|```/gi, "").trim();
    const parsed = DraftSchema.parse(JSON.parse(text));
    return NextResponse.json(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membaca struk.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
