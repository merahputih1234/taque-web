import { connection } from "next/server";
import { Smartphone } from "lucide-react";
import { latestAndroidRelease } from "@/lib/android-release";
import styles from "./welcome.module.css";

/**
 * "Unduh untuk Android": the APK the server currently offers (ANDROID_APK_URL),
 * read per request so a new release needs no rebuild. Hidden when none is set.
 */
export async function AndroidDownload({ tone }: { tone: "light" | "deep" }) {
  await connection();
  const release = latestAndroidRelease(process.env);
  if (!release.downloadUrl) return null;
  const size = process.env.ANDROID_APK_SIZE?.trim();
  const meta = ["APK", release.versionName && `versi ${release.versionName}`, size].filter(Boolean).join(" · ");
  return (
    <a href={release.downloadUrl} download className={`${styles.apk} ${tone === "deep" ? styles.apkDeep : ""}`}>
      <Smartphone size={22} aria-hidden />
      <span>
        <b>Unduh untuk Android</b>
        <small>{meta}</small>
      </span>
    </a>
  );
}
