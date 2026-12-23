import test from "node:test";
import assert from "node:assert/strict";
import { sessionDecision } from "../src/lib/mobile-token.ts";

const now = new Date("2026-12-24T10:00:00Z");
const later = new Date("2027-01-24T10:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

test("missing, expired or frozen sessions are rejected", () => {
  assert.equal(sessionDecision(null, now), "reject");
  assert.equal(sessionDecision({ expiresAt: minutesAgo(1), lastUsedAt: minutesAgo(5), userFrozen: false }, now), "reject");
  assert.equal(sessionDecision({ expiresAt: later, lastUsedAt: minutesAgo(5), userFrozen: true }, now), "reject");
});

test("recently used session is accepted without a write", () => {
  assert.equal(sessionDecision({ expiresAt: later, lastUsedAt: minutesAgo(10), userFrozen: false }, now), "accept");
});

test("session unused for over an hour is accepted and extended", () => {
  assert.equal(sessionDecision({ expiresAt: later, lastUsedAt: minutesAgo(120), userFrozen: false }, now), "accept-and-touch");
});
