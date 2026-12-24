import { connection } from "next/server";
import { Smartphone } from "lucide-react";
import { latestAndroidRelease } from "@/lib/android-release";
import styles from "./welcome.module.css";

/**
 * "Unduh untuk Android": the APK the server currently offers (ANDROID_APK_URL),
 * read per request so a new release needs no rebuild. Hidden when none is set.
 */
export async function AndroidDownload({ tone, label = "Unduh untuk Android" }: { tone: "light" | "deep" | "hero"; label?: string }) {
  await connection();
  const release = latestAndroidRelease(process.env);
  if (!release.downloadUrl) return null;
  const size = process.env.ANDROID_APK_SIZE?.trim();
  const meta = ["APK", release.versionName && `versi ${release.versionName}`, size].filter(Boolean).join(" · ");
  return (
    <a href={release.downloadUrl} download className={`${styles.apk} ${tone === "deep" ? styles.apkDeep : tone === "hero" ? styles.apkHero : ""}`}>
      <Smartphone size={tone === "hero" ? 24 : 22} aria-hidden />
      <span>
        <b>{label}</b>
        <small>{meta}</small>
      </span>
    </a>
  );
}
