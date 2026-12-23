import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticateEmailPassword } from "@/lib/password";
import { allowAttempt, mobileAuthResponse, tooManyAttempts } from "@/lib/mobile-auth-response";

const LoginSchema = z.object({
  email: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(128),
  deviceName: z.string().trim().max(80).default(""),
});

export async function POST(request: NextRequest) {
  const parsed = LoginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Isi email dan kata sandi." }, { status: 400 });
  if (!allowAttempt(request, parsed.data.email)) return tooManyAttempts();

  const user = await authenticateEmailPassword(parsed.data.email, parsed.data.password);
  if (!user) {
    return NextResponse.json({ error: "Email atau kata sandi salah, atau email belum diverifikasi." }, { status: 401 });
  }
  return mobileAuthResponse(user.id, parsed.data.deviceName);
}
