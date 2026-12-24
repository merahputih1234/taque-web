import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { linkGoogleAccount } from "@/lib/accounts";
import { verifyGoogleIdToken } from "@/lib/google-id-token";
import { allowAttempt, mobileAuthResponse, tooManyAttempts } from "@/lib/mobile-auth-response";

const GoogleSchema = z.object({
  idToken: z.string().min(20).max(4096),
  deviceName: z.string().trim().max(80).default(""),
});

export async function POST(request: NextRequest) {
  if (!process.env.GOOGLE_CLIENT_ID?.trim()) {
    return NextResponse.json({ error: "Login Google belum disiapkan." }, { status: 503 });
  }
  const parsed = GoogleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Token Google tidak ada." }, { status: 400 });
  if (!allowAttempt(request)) return tooManyAttempts();

  let profile: { email: string; name: string | null };
  try {
    profile = await verifyGoogleIdToken(parsed.data.idToken);
  } catch (error) {
    // Reason only (no token, no email) so the service log shows why the app's Google sign-in was refused.
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : "unknown";
    console.warn("[mobile/auth/google] token refused:", reason.slice(0, 200));
    return NextResponse.json({ error: "Akun Google tidak bisa dipakai masuk." }, { status: 401 });
  }
  // Same linking as web Google sign-in, so both open the same account.
  const user = await linkGoogleAccount(profile.email, profile.name);
  if (user.isFrozen) return NextResponse.json({ error: "Akun Google tidak bisa dipakai masuk." }, { status: 401 });
  return mobileAuthResponse(user.id, parsed.data.deviceName);
}
