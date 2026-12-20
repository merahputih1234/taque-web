import { NextRequest, NextResponse } from "next/server";
import { isUserAuthorized, unauthorizedResponse } from "@/lib/auth-guard";
import { parseReceiptImage } from "@/lib/receipt-ocr";

export async function POST(request: NextRequest) {
  if (!(await isUserAuthorized())) return unauthorizedResponse();
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "File struk wajib dipilih." }, { status: 400 });
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Ukuran file maksimal 5 MB." }, { status: 400 });
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return NextResponse.json({ error: "Format file harus JPG, PNG, atau WEBP." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    return NextResponse.json(await parseReceiptImage(bytes, file.type));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membaca struk.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
