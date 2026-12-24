import { NextResponse, connection } from "next/server";
import { latestAndroidRelease } from "@/lib/android-release";

/** Public: the Android app asks on launch whether a newer APK is ready. */
export async function GET() {
  // Read the env at request time, so changing it on the server needs no rebuild.
  await connection();
  return NextResponse.json(latestAndroidRelease(process.env), { headers: { "Cache-Control": "no-store" } });
}
