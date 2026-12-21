import "server-only";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";

export async function sendPendingTaqueWelcome(userId: string): Promise<boolean> {
  const settings = await prisma.whatsAppChannelSetting.findUnique({
    where: { id: "global" },
    select: { welcomeEnabled: true },
  });
  if (settings?.welcomeEnabled === false) return false;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      googleEmail: true,
      phoneWa: true,
      whatsappWelcomePending: true,
      whatsappWelcomeSentAt: true,
      onboardingCompleted: true,
    },
  });
  if (!user) throw new Error("Akun TaQue tidak ditemukan.");
  const isAdmin = isAdminEmail(user.email) || isAdminEmail(user.googleEmail);
  if ((!user.onboardingCompleted && !isAdmin) || !user.phoneWa?.trim() || !user.whatsappWelcomePending || user.whatsappWelcomeSentAt) {
    return false;
  }

  const webhookUrl = process.env.WA_BOT_WEBHOOK_URL?.trim();
  const webhookSecret = process.env.WA_WEBHOOK_SECRET?.trim();
  const configuredDashboardUrl = process.env.NEXTAUTH_URL?.trim();
  if (!webhookUrl || !webhookSecret || !configuredDashboardUrl) {
    throw new Error("Integrasi WhatsApp belum dikonfigurasi.");
  }
  let dashboardUrl: string;
  try {
    dashboardUrl = new URL(configuredDashboardUrl).origin;
  } catch {
    throw new Error("NEXTAUTH_URL harus berupa alamat dashboard yang valid.");
  }

  let response: Response;
  try {
    response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": webhookSecret },
      body: JSON.stringify({
        type: "welcome",
        dashboardUrl,
        notifications: [{ phoneWa: user.phoneWa, name: user.name }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("[TaQue Welcome] Bot WhatsApp tidak dapat dihubungi:", error instanceof Error ? error.message : "unknown error");
    throw new Error("Bot WhatsApp belum terhubung. Nyalakan bot lalu coba lagi.");
  }

  const result = await response.json().catch(() => null) as { ok?: boolean; sent?: number } | null;
  if (!response.ok || result?.ok !== true || result.sent !== 1) {
    throw new Error("Salam WhatsApp belum berhasil dikirim. Coba lagi setelah bot terhubung.");
  }

  const marked = await prisma.user.updateMany({
    where: { id: user.id, whatsappWelcomePending: true, whatsappWelcomeSentAt: null },
    data: { whatsappWelcomePending: false, whatsappWelcomeSentAt: new Date() },
  });
  return marked.count > 0;
}
