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

const MULTICAST_LIMIT = 500;

/** One data message to many phones, 500 per FCM call; uninstalled tokens are forgotten. Returns phones reached. */
async function sendToTokens(firebaseApp: App, tokens: string[], payload: PushPayload): Promise<number> {
  let reached = 0;
  for (let index = 0; index < tokens.length; index += MULTICAST_LIMIT) {
    const batch = tokens.slice(index, index + MULTICAST_LIMIT);
    const result = await getMessaging(firebaseApp).sendEachForMulticast({
      tokens: batch,
      data: pushData(payload),
      android: { priority: payload.type === "sync" ? "normal" : "high" },
    });
    const dead = deadTokens(batch, result.responses);
    if (dead.length) await prismaBase.pushDevice.deleteMany({ where: { token: { in: dead } } });
    reached += result.successCount;
  }
  return reached;
}

/** Sends a data message to every phone of the user. Never throws: a failed push must not fail the request that caused it. */
export async function sendPush(userId: string, payload: PushPayload): Promise<number> {
  return sendPushToUsers([userId], payload);
}

/** The same message to every phone of these users (an announcement). Never throws. */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  try {
    const firebaseApp = firebase();
    if (!firebaseApp || !userIds.length) return 0;
    const devices = await prismaBase.pushDevice.findMany({ where: { userId: { in: userIds } }, select: { token: true } });
    if (!devices.length) return 0;
    return await sendToTokens(firebaseApp, devices.map((device) => device.token), payload);
  } catch (error) {
    console.error("[push] gagal mengirim:", error instanceof Error ? error.message : error);
    return 0;
  }
}
