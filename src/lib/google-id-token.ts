import { createRemoteJWKSet, jwtVerify } from "jose";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Checks a Google ID token from Android Credential Manager; it must be issued for the web client ID. */
export async function verifyGoogleIdToken(idToken: string): Promise<{ email: string; name: string | null }> {
  const { payload } = await jwtVerify(idToken, googleKeys, {
    issuer: ["accounts.google.com", "https://accounts.google.com"],
    audience: process.env.GOOGLE_CLIENT_ID?.trim(),
  });
  if (typeof payload.email !== "string" || payload.email_verified !== true) {
    throw new Error("Email Google belum terverifikasi.");
  }
  return { email: payload.email, name: typeof payload.name === "string" ? payload.name : null };
}
