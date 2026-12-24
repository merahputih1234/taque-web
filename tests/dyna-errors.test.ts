import test from "node:test";
import assert from "node:assert/strict";
import { friendlyDynaError, isTransientDynaError, withRetry } from "../src/lib/dyna-errors.ts";

const GEMINI_503 = new Error(
  "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent: [503 Service Unavailable] The model is overloaded.",
);

test("503 and 429 from Gemini are transient", () => {
  assert.equal(isTransientDynaError(GEMINI_503), true);
  assert.equal(isTransientDynaError(new Error("[GoogleGenerativeAI Error]: [429 Too Many Requests] quota")), true);
});

test("client errors and unknown values are not transient", () => {
  assert.equal(isTransientDynaError(new Error("[GoogleGenerativeAI Error]: [400 Bad Request] invalid prompt")), false);
  assert.equal(isTransientDynaError(new Error("Unexpected token in JSON")), false);
  assert.equal(isTransientDynaError("503"), false);
});

test("a transient failure is shown in plain Indonesian, never the raw error", () => {
  const message = friendlyDynaError(GEMINI_503);
  assert.equal(message, "Dyna lagi sibuk nih, coba lagi bentar lagi ya.");
  assert.equal(message.includes("GoogleGenerativeAI"), false);
});

test("any other failure gets the generic Indonesian message", () => {
  const message = friendlyDynaError(new Error("[GoogleGenerativeAI Error]: [400 Bad Request] invalid prompt"));
  assert.equal(message, "Dyna belum bisa nangkep pesan ini. Coba kirim lagi ya.");
  assert.equal(message.includes("GoogleGenerativeAI"), false);
});

test("withRetry returns the value of a retry after one transient failure", async () => {
  let calls = 0;
  const value = await withRetry(
    async () => {
      calls += 1;
      if (calls === 1) throw GEMINI_503;
      return "ok";
    },
    { attempts: 2, delayMs: 0, isRetryable: isTransientDynaError },
  );
  assert.equal(value, "ok");
  assert.equal(calls, 2);
});

test("withRetry does not retry a non-transient failure", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(
      async () => {
        calls += 1;
        throw new Error("[400 Bad Request] invalid prompt");
      },
      { attempts: 2, delayMs: 0, isRetryable: isTransientDynaError },
    ),
    /400 Bad Request/,
  );
  assert.equal(calls, 1);
});

test("withRetry gives up after the last attempt and rethrows that error", async () => {
  let calls = 0;
  await assert.rejects(
    withRetry(
      async () => {
        calls += 1;
        throw GEMINI_503;
      },
      { attempts: 2, delayMs: 0, isRetryable: isTransientDynaError },
    ),
    /503 Service Unavailable/,
  );
  assert.equal(calls, 2);
});
