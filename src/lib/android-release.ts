export type AndroidRelease = { versionCode: number; versionName: string; downloadUrl: string };

const NO_UPDATE: AndroidRelease = { versionCode: 0, versionName: "", downloadUrl: "" };

/** The newest APK the owner published, from ANDROID_VERSION_CODE, ANDROID_VERSION_NAME and ANDROID_APK_URL. */
export function latestAndroidRelease(env: Record<string, string | undefined>): AndroidRelease {
  const versionCode = Number(env.ANDROID_VERSION_CODE?.trim());
  const downloadUrl = env.ANDROID_APK_URL?.trim() ?? "";
  if (!Number.isInteger(versionCode) || versionCode <= 0 || !downloadUrl.startsWith("https://")) return { ...NO_UPDATE };
  return { versionCode, versionName: env.ANDROID_VERSION_NAME?.trim() ?? "", downloadUrl };
}
