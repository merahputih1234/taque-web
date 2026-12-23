const CALLBACK_ERRORS: Record<string, string> = {
  AccessDenied: "Google menolak akses untuk akun ini. Pastikan email Google sudah terverifikasi dan akun TaQue tidak sedang dibekukan.",
  OAuthAccountNotLinked: "Email ini sudah terdaftar dengan cara masuk lain. Masuk dengan email dan kata sandi.",
};

/** Shown when Google sends the user back to /login?error=... */
export function googleCallbackError(code?: string) {
  if (!code) return "";
  return CALLBACK_ERRORS[code] ?? "Proses masuk dengan Google tidak selesai. Coba lagi.";
}
