import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { findMobileSession } from "@/lib/mobile-session";
import { readBearer } from "@/lib/mobile-token";
import { prismaBase } from "@/lib/prisma-base";

const Body = z.object({ token: z.string().trim().min(20).max(4096) });

/** The app's Firebase token. A token used by another account before now belongs to this session only. */
export async function POST(request: NextRequest) {
  const bearer = readBearer(request.headers.get("authorization"));
  const session = bearer ? await findMobileSession(bearer) : null;
  if (!session) return NextResponse.json({ error: "Masuk lagi untuk menyalakan notifikasi." }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Token notifikasi tidak valid." }, { status: 400 });
  const { token } = parsed.data;
  await prismaBase.pushDevice.upsert({
    where: { token },
    create: { token, userId: session.user.id, mobileSessionId: session.id },
    update: { userId: session.user.id, mobileSessionId: session.id, lastSeenAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
