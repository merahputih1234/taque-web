import test from "node:test";
import assert from "node:assert/strict";
import { chooseAdmin } from "../src/lib/admin-access.ts";

const ADMIN = "owner@taque.my.id";
const admin = { email: "owner@taque.my.id", isFrozen: false };
const frozenAdmin = { email: "owner@taque.my.id", isFrozen: true };
const user = { email: "someone@example.com", isFrozen: false };

test("admin token allowed", () => {
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: admin, cookieUser: null }, ADMIN), admin);
});

test("normal user token refused", () => {
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: user, cookieUser: null }, ADMIN), null);
});

test("frozen admin token refused", () => {
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: frozenAdmin, cookieUser: null }, ADMIN), null);
});

test("bearer refused never falls back to cookie", () => {
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: null, cookieUser: admin }, ADMIN), null);
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: user, cookieUser: admin }, ADMIN), null);
});

test("cookie path unchanged: admin allowed, others and frozen refused", () => {
  assert.equal(chooseAdmin({ hasBearer: false, bearerUser: null, cookieUser: admin }, ADMIN), admin);
  assert.equal(chooseAdmin({ hasBearer: false, bearerUser: null, cookieUser: user }, ADMIN), null);
  assert.equal(chooseAdmin({ hasBearer: false, bearerUser: null, cookieUser: frozenAdmin }, ADMIN), null);
  assert.equal(chooseAdmin({ hasBearer: false, bearerUser: null, cookieUser: null }, ADMIN), null);
});

test("no admin email configured refuses everyone", () => {
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: admin, cookieUser: null }, undefined), null);
  assert.equal(chooseAdmin({ hasBearer: false, bearerUser: null, cookieUser: admin }, ""), null);
});

test("admin email matches without case or spaces", () => {
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: { email: " Owner@TaQue.my.id ", isFrozen: false }, cookieUser: null }, ADMIN)?.isFrozen, false);
});

test("admin signed in with Google is allowed by googleEmail, like the web", () => {
  const googleAdmin = { email: "old@example.com", googleEmail: "owner@taque.my.id", isFrozen: false };
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: googleAdmin, cookieUser: null }, ADMIN), googleAdmin);
  const frozenGoogleAdmin = { ...googleAdmin, isFrozen: true };
  assert.equal(chooseAdmin({ hasBearer: true, bearerUser: frozenGoogleAdmin, cookieUser: null }, ADMIN), null);
});
