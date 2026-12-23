import { NextResponse, type NextRequest } from "next/server";
import { deleteMobileSession } from "@/lib/mobile-session";
import { readBearer } from "@/lib/mobile-token";

export async function POST(request: NextRequest) {
  const token = readBearer(request.headers.get("authorization"));
  if (token) await deleteMobileSession(token);
  return NextResponse.json({ ok: true });
}
