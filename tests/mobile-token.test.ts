import test from "node:test";
import assert from "node:assert/strict";
import { generateToken, hashToken, readBearer, MOBILE_SESSION_DAYS } from "../src/lib/mobile-token.ts";

test("readBearer accepts any casing and trims", () => {
  assert.equal(readBearer("Bearer abc "), "abc");
  assert.equal(readBearer("bearer abc"), "abc");
});

test("readBearer rejects other schemes and empty values", () => {
  assert.equal(readBearer("Basic x"), null);
  assert.equal(readBearer(null), null);
  assert.equal(readBearer("Bearer "), null);
});

test("hashToken is hex SHA-256", () => {
  assert.equal(hashToken("a"), "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb");
});

test("generateToken gives distinct 32-byte base64url tokens", () => {
  const first = generateToken();
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, generateToken());
  assert.equal(MOBILE_SESSION_DAYS, 90);
});
