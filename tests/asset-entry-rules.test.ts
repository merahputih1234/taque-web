import test from "node:test";
import assert from "node:assert/strict";
import { changeEffects, entryEffects, entryKind, removeEffects } from "../src/lib/asset-entry-rules.ts";

const one = { assetId: "a" };
const two = { assetId: "a", toAssetId: "b" };

test("each kind moves the asset and the wallet the way it was recorded", () => {
  assert.deepEqual(entryEffects("ACCOUNT_INCOME", 100, one), { assets: { a: 100 }, wallet: 0 });
  assert.deepEqual(entryEffects("ACCOUNT_EXPENSE", 100, one), { assets: { a: -100 }, wallet: 0 });
  assert.deepEqual(entryEffects("WALLET_TO_ASSET", 100, one), { assets: { a: 100 }, wallet: -100 });
  assert.deepEqual(entryEffects("ASSET_TO_WALLET", 100, one), { assets: { a: -100 }, wallet: 100 });
  assert.deepEqual(entryEffects("BETWEEN", 100, two), { assets: { a: -100, b: 100 }, wallet: 0 });
});

test("lowering a recorded income takes the difference back from the asset", () => {
  assert.deepEqual(changeEffects("ACCOUNT_INCOME", 100, 60, one), { assets: { a: -40 }, wallet: 0 });
});

test("raising an expense paid from an account takes more from it", () => {
  assert.deepEqual(changeEffects("ACCOUNT_EXPENSE", 100, 130, one), { assets: { a: -30 }, wallet: 0 });
});

test("removing a wallet-to-asset move gives the money back to the wallet", () => {
  assert.deepEqual(removeEffects("WALLET_TO_ASSET", 50, one), { assets: { a: -50 }, wallet: 50 });
});

test("editing a move between assets changes both sides", () => {
  assert.deepEqual(changeEffects("BETWEEN", 30, 45, two), { assets: { a: -15, b: 15 }, wallet: 0 });
});

test("an unchanged amount changes nothing", () => {
  assert.deepEqual(changeEffects("ASSET_TO_WALLET", 70, 70, one), { assets: { a: 0 }, wallet: 0 });
});

test("the kind comes from the linked transaction, or the group of two legs", () => {
  assert.equal(entryKind({ source: "ACCOUNT", type: "INCOME", transferType: "DEPOSIT", grouped: false }), "ACCOUNT_INCOME");
  assert.equal(entryKind({ source: "ACCOUNT", type: "EXPENSE", transferType: "WITHDRAW", grouped: false }), "ACCOUNT_EXPENSE");
  assert.equal(entryKind({ source: "ASSET", type: "EXPENSE", transferType: "DEPOSIT", grouped: false }), "WALLET_TO_ASSET");
  assert.equal(entryKind({ source: "ASSET", type: "INCOME", transferType: "WITHDRAW", grouped: false }), "ASSET_TO_WALLET");
  assert.equal(entryKind({ transferType: "WITHDRAW", grouped: true }), "BETWEEN");
  assert.equal(entryKind({ transferType: "DEPOSIT", grouped: true }), "BETWEEN");
});

test("an entry with no link has no kind and cannot be changed", () => {
  assert.equal(entryKind({ transferType: "DEPOSIT", grouped: false }), null);
  assert.equal(entryKind({ source: "SAVINGS", type: "EXPENSE", transferType: "WITHDRAW", grouped: false }), null);
});
