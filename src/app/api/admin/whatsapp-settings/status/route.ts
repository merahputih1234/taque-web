import { NextResponse } from "next/server";
import { getAdminAccount } from "@/lib/admin";

type BotConnectionStatus = "connected" | "disconnected" | "error";

function statusResponse(status: BotConnectionStatus, httpStatus = 200) {
  return NextResponse.json(
    { status },
    {
      status: httpStatus,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET() {
  if (!(await getAdminAccount())) {
    return NextResponse.json(
      { error: "Akses khusus admin." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const webhookUrl = process.env.WA_BOT_WEBHOOK_URL?.trim();
  const webhookSecret = process.env.WA_WEBHOOK_SECRET?.trim();

  if (!webhookUrl || !webhookSecret) {
    console.error("[Admin WhatsApp Status] Bot webhook is not configured.");
    return statusResponse("error", 503);
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": webhookSecret,
      },
      body: JSON.stringify({ type: "status" }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const result = await response.json() as { ok?: unknown; connected?: unknown } | null;

    if (!response.ok || result?.ok !== true || typeof result.connected !== "boolean") {
      console.error(
        `[Admin WhatsApp Status] Bot status probe failed with HTTP ${response.status}.`,
      );
      return statusResponse("error", 502);
    }

    return statusResponse(result.connected ? "connected" : "disconnected");
  } catch (error) {
    console.error(
      "[Admin WhatsApp Status] Bot status probe failed:",
      error instanceof Error ? error.message : "Unknown error.",
    );
    return statusResponse("error", 502);
  }
}
