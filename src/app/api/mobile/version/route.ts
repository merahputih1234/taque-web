import { NextResponse } from "next/server";
import { latestAndroidRelease } from "@/lib/android-release";

export const dynamic = "force-dynamic";

/** Public: the Android app asks on launch whether a newer APK is ready. */
export function GET() {
  return NextResponse.json(latestAndroidRelease(process.env), { headers: { "Cache-Control": "no-store" } });
}
