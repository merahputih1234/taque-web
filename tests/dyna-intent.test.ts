import test from "node:test";
import assert from "node:assert/strict";
import { isWalletTransferQuestion, walletTransferDirection, walletTransferGuidance } from "../src/lib/dyna-intent.ts";

test("direction follows the wording: tarik or ke dompet means back to the wallet", () => {
  assert.equal(walletTransferDirection("tarik saldo aset ke dompet"), "withdraw");
  assert.equal(walletTransferDirection("pindah dana dari bank ke dompet"), "withdraw");
  assert.equal(walletTransferDirection("pindahkan isi dompet ke aset"), "deposit");
  assert.equal(walletTransferDirection("isi aset dari dompet"), "deposit");
});

test("asking to move wallet money into or out of an asset is recognised", () => {
  assert.equal(isWalletTransferQuestion("pindahkan isi dompet ke aset"), true);
  assert.equal(isWalletTransferQuestion("pindah dana dari dompet ke bank"), true);
  assert.equal(isWalletTransferQuestion("tarik saldo aset ke dompet"), true);
  assert.equal(isWalletTransferQuestion("isi aset dari dompet"), true);
  assert.equal(isWalletTransferQuestion("setor dompet ke e-wallet"), true);
});

test("ordinary questions and expenses are not treated as transfers", () => {
  assert.equal(isWalletTransferQuestion("berapa isi dompetku"), false);
  assert.equal(isWalletTransferQuestion("beli bensin 20k pakai dompet"), false);
  assert.equal(isWalletTransferQuestion("transfer ke BCA 500rb"), false);
  assert.equal(isWalletTransferQuestion("isi dompet 100rb"), false);
});

test("guidance for depositing points to the Isi button and says Dyna does not move money itself", () => {
  const text = walletTransferGuidance("deposit");
  assert.match(text, /tombol Isi/);
  assert.match(text, /Dompet/);
  assert.match(text, /Dyna nggak memindahkan dana sendiri/);
});

test("guidance for withdrawing points to the Tarik button", () => {
  assert.match(walletTransferGuidance("withdraw"), /tombol Tarik/);
});
