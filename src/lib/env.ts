import "server-only";

type EnvStatus = "missing" | "configured";

export function getServerEnvStatus() {
  const required = ["GEMINI_API_KEY", "DATABASE_URL", "WA_BOT_WEBHOOK_URL", "WA_WEBHOOK_SECRET", "CRON_SECRET"] as const;
  const result: Record<string, EnvStatus> = {};
  for (const name of required) result[name] = process.env[name]?.trim() ? "configured" : "missing";
  return result;
}

export function requireServerEnv(names: readonly string[]) {
  const missing = names.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    throw new Error(`Konfigurasi belum lengkap: ${missing.join(", ")}.`);
  }
}
