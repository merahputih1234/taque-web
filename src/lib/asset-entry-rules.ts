/**
 * How a money entry that touches an asset moves balances. Pure, so edits and
 * deletes can be checked in tests: an edit applies new − old, a delete −old.
 */
export type AssetEntryKind = "ACCOUNT_INCOME" | "ACCOUNT_EXPENSE" | "WALLET_TO_ASSET" | "ASSET_TO_WALLET" | "BETWEEN";

/** The asset of the entry; for BETWEEN, assetId is the source and toAssetId the destination. */
export type EntryAssets = { assetId: string; toAssetId?: string };

export type Effects = { assets: Record<string, number>; wallet: number };

const clean = (value: number) => value + 0; // turns -0 into 0

export function entryEffects(kind: AssetEntryKind, amount: number, assets: EntryAssets): Effects {
  switch (kind) {
    case "ACCOUNT_INCOME": return { assets: { [assets.assetId]: amount }, wallet: 0 };
    case "ACCOUNT_EXPENSE": return { assets: { [assets.assetId]: -amount }, wallet: 0 };
    case "WALLET_TO_ASSET": return { assets: { [assets.assetId]: amount }, wallet: -amount };
    case "ASSET_TO_WALLET": return { assets: { [assets.assetId]: -amount }, wallet: amount };
    case "BETWEEN": {
      if (!assets.toAssetId) throw new Error("Aset tujuan tidak ditemukan.");
      return { assets: { [assets.assetId]: -amount, [assets.toAssetId]: amount }, wallet: 0 };
    }
  }
}

export function changeEffects(kind: AssetEntryKind, oldAmount: number, newAmount: number, assets: EntryAssets): Effects {
  const before = entryEffects(kind, oldAmount, assets);
  const after = entryEffects(kind, newAmount, assets);
  const result: Effects = { assets: {}, wallet: clean(after.wallet - before.wallet) };
  for (const id of Object.keys(after.assets)) result.assets[id] = clean(after.assets[id] - before.assets[id]);
  return result;
}

export function removeEffects(kind: AssetEntryKind, amount: number, assets: EntryAssets): Effects {
  const before = entryEffects(kind, amount, assets);
  const result: Effects = { assets: {}, wallet: clean(-before.wallet) };
  for (const id of Object.keys(before.assets)) result.assets[id] = clean(-before.assets[id]);
  return result;
}

/**
 * Which kind an asset row is: from its linked wallet transaction, or BETWEEN when
 * it is one of two grouped legs. Null means it is not linked and stays read-only
 * (older rows that could not be matched, or moves with a savings goal).
 */
export function entryKind(entry: {
  source?: string | null;
  type?: string | null;
  transferType: string;
  grouped: boolean;
}): AssetEntryKind | null {
  if (entry.source === "ACCOUNT") return entry.type === "INCOME" ? "ACCOUNT_INCOME" : "ACCOUNT_EXPENSE";
  if (entry.source === "ASSET") return entry.transferType === "DEPOSIT" ? "WALLET_TO_ASSET" : "ASSET_TO_WALLET";
  if (!entry.source && entry.grouped) return "BETWEEN";
  return null;
}
