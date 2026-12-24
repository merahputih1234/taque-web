import test from "node:test";
import assert from "node:assert/strict";
import { latestAndroidRelease } from "../src/lib/android-release.ts";

const none = { versionCode: 0, versionName: "", downloadUrl: "" };

test("returns the configured release", () => {
  assert.deepEqual(
    latestAndroidRelease({ ANDROID_VERSION_CODE: "2", ANDROID_VERSION_NAME: "1.1.0", ANDROID_APK_URL: "https://taque.my.id/download/taque.apk" }),
    { versionCode: 2, versionName: "1.1.0", downloadUrl: "https://taque.my.id/download/taque.apk" },
  );
});

test("missing or non-numeric version code offers no update", () => {
  assert.deepEqual(latestAndroidRelease({}), none);
  assert.deepEqual(latestAndroidRelease({ ANDROID_VERSION_CODE: "abc", ANDROID_VERSION_NAME: "1.1.0", ANDROID_APK_URL: "https://taque.my.id/a.apk" }), none);
});

test("a download link that is not https offers no update", () => {
  assert.deepEqual(latestAndroidRelease({ ANDROID_VERSION_CODE: "2", ANDROID_VERSION_NAME: "1.1.0", ANDROID_APK_URL: "http://taque.my.id/a.apk" }), none);
});
