import test from "node:test";
import assert from "node:assert/strict";
import { summarizeDelivery } from "../src/lib/whatsapp-announcement-log.ts";

test("counts sent results and treats every other status as failed", () => {
  assert.deepEqual(
    summarizeDelivery([{ status: "sent" }, { status: "failed" }, { status: "skipped" }, { status: "sent" }]),
    { recipientCount: 4, sentCount: 2, failedCount: 2 },
  );
});

test("an empty result list counts as zero recipients", () => {
  assert.deepEqual(summarizeDelivery([]), { recipientCount: 0, sentCount: 0, failedCount: 0 });
});

test("when every recipient got the message, nothing failed", () => {
  assert.deepEqual(
    summarizeDelivery([{ status: "sent" }, { status: "sent" }]),
    { recipientCount: 2, sentCount: 2, failedCount: 0 },
  );
});
