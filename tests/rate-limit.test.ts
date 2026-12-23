import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/lib/rate-limit.ts";

test("blocks after the limit and allows again once the window passes", () => {
  const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
  assert.equal(limiter.hit("ip", 0), true);
  assert.equal(limiter.hit("ip", 1), true);
  assert.equal(limiter.hit("ip", 2), false);
  assert.equal(limiter.hit("ip", 1001), true);
});

test("keys are counted separately", () => {
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
  assert.equal(limiter.hit("a", 0), true);
  assert.equal(limiter.hit("b", 0), true);
  assert.equal(limiter.hit("a", 1), false);
});
