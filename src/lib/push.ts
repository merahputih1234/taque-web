import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { prismaBase } from "@/lib/prisma-base";
import { deadTokens, pushData, type PushPayload } from "@/lib/push-rules";

let app: App | null | undefined;

/** The Firebase app from FIREBASE_SERVICE_ACCOUNT (the service-account JSON); null when it is not configured. */
function firebase(): App | null {
  if (app !== undefined) return app;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return (app = null);
  try {
    const account = JSON.parse(raw) as { project_id: string; client_email: string; private_key: string };
    app = getApps().find((item) => item.name === "taque-push")
      ?? initializeApp({ credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }) }, "taque-push");
  } catch (error) {
    console.error("[push] FIREBASE_SERVICE_ACCOUNT tidak bisa dibaca:", error instanceof Error ? error.message : error);
    app = null;
  }
  return app;
}

export function isPushConfigured() {
  return firebase() !== null;
}

/** Sends a data message to every phone of the user. Never throws: a failed push must not fail the request that caused it. */
export async function sendPush(userId: string, payload: PushPayload): Promise<number> {
  try {
    const firebaseApp = firebase();
    if (!firebaseApp) return 0;
    const devices = await prismaBase.pushDevice.findMany({ where: { userId }, select: { token: true } });
    if (!devices.length) return 0;
    const tokens = devices.map((device) => device.token);
    const result = await getMessaging(firebaseApp).sendEachForMulticast({
      tokens,
      data: pushData(payload),
      android: { priority: payload.type === "sync" ? "normal" : "high" },
    });
    const dead = deadTokens(tokens, result.responses);
    if (dead.length) await prismaBase.pushDevice.deleteMany({ where: { token: { in: dead } } });
    return result.successCount;
  } catch (error) {
    console.error("[push] gagal mengirim:", error instanceof Error ? error.message : error);
    return 0;
  }
}
