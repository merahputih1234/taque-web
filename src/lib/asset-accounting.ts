import { Prisma } from "@prisma/client";
import type { Db } from "@/lib/prisma";
import { randomUUID } from "node:crypto";
import { getAppDateKey, parseAppDate, parseAppDateAtCurrentTime } from "@/lib/datetime";
import {
  changeEffects,
  entryKind,
  removeEffects,
  type AssetEntryKind,
  type Effects,
  type EntryAssets,
} from "@/lib/asset-entry-rules";

type AccountTransactionInput = {
  assetId: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  date: string;
  category: string;
  description: string;
};

type AssetTransferInput = {
  fromAssetId: string;
  toAssetId: string;
  amount: number;
  date?: string;
  notes?: string;
};

type WalletAssetTransferInput = {
  assetId: string;
  type: "DEPOSIT" | "WITHDRAW";
  amount: number;
  date?: string;
  notes?: string;
};

export async function recordAccountTransaction(
  tx: Db,
  userId: string,
  input: AccountTransactionInput,
) {
  const asset = await tx.asset.findFirst({ where: { id: input.assetId, userId } });
  if (!asset) throw new Error("Rekening bank atau e-wallet tidak ditemukan.");

  const amount = new Prisma.Decimal(input.amount);
  const updated = await tx.asset.updateMany({
    where: {
      id: input.assetId,
      userId,
      ...(input.type === "EXPENSE" ? { balance: { gte: amount } } : {}),
    },
    data: { balance: input.type === "INCOME" ? { increment: amount } : { decrement: amount } },
  });
  if (!updated.count) throw new Error("Saldo aset tidak cukup atau baru saja berubah.");

  const date = parseAppDateAtCurrentTime(input.date);
  const transaction = await tx.transaction.create({
    data: {
      userId,
      type: input.type,
      category: input.category,
      amount,
      date,
      description: input.description,
      source: "ACCOUNT",
    },
  });
  await tx.assetTransfer.create({
    data: {
      assetId: input.assetId,
      type: input.type === "INCOME" ? "DEPOSIT" : "WITHDRAW",
      amount,
      notes: input.description,
      createdAt: date,
      transactionId: transaction.id,
    },
  });
  const updatedAsset = await tx.asset.findUniqueOrThrow({ where: { id: input.assetId } });
  return {
    asset: { ...updatedAsset, balance: Number(updatedAsset.balance) },
    transaction: { ...transaction, amount: Number(transaction.amount) },
  };
}

export async function transferBetweenAssets(
  tx: Db,
  userId: string,
  input: AssetTransferInput,
) {
  if (input.fromAssetId === input.toAssetId) throw new Error("Pilih dua rekening yang berbeda.");
  const [fromAsset, toAsset] = await Promise.all([
    tx.asset.findFirst({ where: { id: input.fromAssetId, userId } }),
    tx.asset.findFirst({ where: { id: input.toAssetId, userId } }),
  ]);
  if (!fromAsset || !toAsset) throw new Error("Rekening sumber atau tujuan tidak ditemukan.");

  const amount = new Prisma.Decimal(input.amount);
  const withdrawn = await tx.asset.updateMany({
    where: { id: input.fromAssetId, userId, balance: { gte: amount } },
    data: { balance: { decrement: amount } },
  });
  if (!withdrawn.count) throw new Error("Saldo rekening sumber tidak cukup atau baru saja berubah.");
  await tx.asset.update({
    where: { id: input.toAssetId },
    data: { balance: { increment: amount } },
  });

  const transferAt = input.date ? parseAppDateAtCurrentTime(input.date) : new Date();
  const groupId = randomUUID();
  await tx.assetTransfer.createMany({
    data: [
      { assetId: input.fromAssetId, type: "WITHDRAW", amount, notes: input.notes, createdAt: transferAt, groupId },
      { assetId: input.toAssetId, type: "DEPOSIT", amount, notes: input.notes, createdAt: transferAt, groupId },
    ],
  });
  const [updatedFromAsset, updatedToAsset] = await Promise.all([
    tx.asset.findUniqueOrThrow({ where: { id: input.fromAssetId } }),
    tx.asset.findUniqueOrThrow({ where: { id: input.toAssetId } }),
  ]);
  return {
    fromAsset: { ...updatedFromAsset, balance: Number(updatedFromAsset.balance) },
    toAsset: { ...updatedToAsset, balance: Number(updatedToAsset.balance) },
  };
}

export async function transferAssetWithWallet(
  tx: Db,
  userId: string,
  input: WalletAssetTransferInput,
) {
  const asset = await tx.asset.findFirst({ where: { id: input.assetId, userId } });
  if (!asset) return null;

  const transactions = await tx.transaction.findMany({
    where: { userId, source: { not: "ACCOUNT" } },
    select: { type: true, amount: true },
  });
  const walletBalance = transactions.reduce(
    (sum, item) => sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)),
    0,
  );
  if (input.type === "DEPOSIT" && input.amount > walletBalance) {
    throw new Error("Saldo dompet tidak cukup untuk transfer ke aset.");
  }
  if (input.type === "WITHDRAW" && input.amount > Number(asset.balance)) {
    throw new Error("Saldo aset tidak cukup untuk ditarik.");
  }

  const amount = new Prisma.Decimal(input.amount);
  const updated = await tx.asset.updateMany({
    where: {
      id: input.assetId,
      userId,
      ...(input.type === "WITHDRAW" ? { balance: { gte: amount } } : {}),
    },
    data: { balance: input.type === "DEPOSIT" ? { increment: amount } : { decrement: amount } },
  });
  if (!updated.count) throw new Error("Saldo aset berubah. Muat ulang lalu coba lagi.");

  const transferAt = input.date ? parseAppDateAtCurrentTime(input.date) : new Date();
  const transaction = await tx.transaction.create({
    data: {
      userId,
      type: input.type === "DEPOSIT" ? "EXPENSE" : "INCOME",
      category: "Transfer aset",
      amount,
      date: transferAt,
      description: walletMoveDescription(input.type, asset.name, input.notes),
      source: "ASSET",
      isRead: true,
    },
  });
  await tx.assetTransfer.create({
    data: { assetId: input.assetId, type: input.type, amount, notes: input.notes, createdAt: transferAt, transactionId: transaction.id },
  });
  const updatedAsset = await tx.asset.findUniqueOrThrow({ where: { id: input.assetId } });
  return { ...updatedAsset, balance: Number(updatedAsset.balance) };
}

function walletMoveDescription(type: "DEPOSIT" | "WITHDRAW", assetName: string, notes?: string | null) {
  return `${type === "DEPOSIT" ? "Pindah ke" : "Tarik dari"} ${assetName}${notes ? ` · ${notes}` : ""}`;
}

/** A refusal the routes pass on with its status. */
export class AssetEntryError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const LOCKED_ENTRY = "Catatan ini tidak bisa diubah: terhubung ke tabungan atau dicatat sebelum fitur edit ada.";

/** An entry is reached from its wallet-history row or from any of its asset rows. */
export type AssetEntryRef = { transactionId: string } | { transferId: string };

export type AssetEntryPatch = {
  amount?: number;
  /** YYYY-MM-DD (keeps the original time of day) or a full ISO time. */
  date?: string;
  description?: string;
  category?: string;
};

const legInclude = { transaction: true, asset: { select: { name: true } } } as const;

async function loadEntry(tx: Db, userId: string, ref: AssetEntryRef) {
  const first = "transactionId" in ref
    ? await tx.assetTransfer.findFirst({ where: { transactionId: ref.transactionId, asset: { userId } }, include: legInclude })
    : await tx.assetTransfer.findFirst({ where: { id: ref.transferId, asset: { userId } }, include: legInclude });
  if (!first) {
    if ("transactionId" in ref && await tx.transaction.findFirst({ where: { id: ref.transactionId, userId }, select: { id: true } })) {
      throw new AssetEntryError(LOCKED_ENTRY, 409);
    }
    throw new AssetEntryError("Catatan tidak ditemukan.", 404);
  }
  const legs = !first.transactionId && first.groupId
    ? await tx.assetTransfer.findMany({ where: { groupId: first.groupId, asset: { userId } }, include: legInclude })
    : [first];
  const kind = entryKind({
    source: first.transaction?.source,
    type: first.transaction?.type,
    transferType: first.type,
    grouped: legs.length === 2,
  });
  if (!kind) throw new AssetEntryError(LOCKED_ENTRY, 409);
  const out = legs.find((leg) => leg.type === "WITHDRAW") ?? first;
  const into = legs.find((leg) => leg.type === "DEPOSIT") ?? first;
  const assets: EntryAssets = kind === "BETWEEN" ? { assetId: out.assetId, toAssetId: into.assetId } : { assetId: first.assetId };
  const names: Record<string, string> = Object.fromEntries(legs.map((leg) => [leg.assetId, leg.asset.name]));
  const transaction = first.transaction;
  const notes = kind === "ACCOUNT_INCOME" || kind === "ACCOUNT_EXPENSE" ? transaction?.description ?? "" : first.notes ?? "";
  return { kind, assets, names, legs, transaction, notes, amount: Number(first.amount), date: first.createdAt };
}

async function walletBalance(tx: Db, userId: string) {
  const rows = await tx.transaction.findMany({ where: { userId, source: { not: "ACCOUNT" } }, select: { type: true, amount: true } });
  return rows.reduce((sum, item) => sum + (item.type === "INCOME" ? Number(item.amount) : -Number(item.amount)), 0);
}

async function applyEffects(tx: Db, userId: string, effects: Effects, names: Record<string, string>) {
  const wallet = Math.round(effects.wallet * 100) / 100;
  if (wallet < 0 && (await walletBalance(tx, userId)) + wallet < 0) {
    throw new AssetEntryError("Saldo dompet tidak cukup untuk perubahan ini.");
  }
  for (const [assetId, raw] of Object.entries(effects.assets)) {
    const delta = Math.round(raw * 100) / 100;
    if (delta === 0) continue;
    const amount = new Prisma.Decimal(Math.abs(delta));
    const updated = await tx.asset.updateMany({
      where: { id: assetId, userId, ...(delta < 0 ? { balance: { gte: amount } } : {}) },
      data: { balance: delta > 0 ? { increment: amount } : { decrement: amount } },
    });
    if (!updated.count) throw new AssetEntryError(`Saldo ${names[assetId] ?? "aset"} tidak cukup untuk perubahan ini.`);
  }
}

/** Moves to another day but keeps the time of day, so the order within a day stays. */
function nextDate(original: Date, value: string | undefined) {
  if (!value) return original;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return parseAppDate(value);
  const originalKey = getAppDateKey(original);
  if (value === originalKey) return original;
  return new Date(parseAppDate(value).getTime() + (original.getTime() - parseAppDate(originalKey).getTime()));
}

/**
 * Changes an entry that touches an asset and moves every balance by the difference.
 * Returns the wallet-history row, or null for a move between two assets.
 */
export async function editAssetEntry(tx: Db, userId: string, ref: AssetEntryRef, patch: AssetEntryPatch) {
  const entry = await loadEntry(tx, userId, ref);
  const amount = patch.amount ?? entry.amount;
  if (!(amount > 0)) throw new AssetEntryError("Nominal harus lebih dari 0.");
  await applyEffects(tx, userId, changeEffects(entry.kind, entry.amount, amount, entry.assets), entry.names);

  const date = nextDate(entry.date, patch.date);
  const notes = patch.description !== undefined ? patch.description.trim() : entry.notes;
  const decimal = new Prisma.Decimal(amount);
  await tx.assetTransfer.updateMany({
    where: { id: { in: entry.legs.map((leg) => leg.id) } },
    data: { amount: decimal, createdAt: date, notes: notes || null },
  });
  if (!entry.transaction) return null;

  const isAccount = entry.kind === "ACCOUNT_INCOME" || entry.kind === "ACCOUNT_EXPENSE";
  const category = isAccount && patch.category?.trim() ? patch.category.trim() : entry.transaction.category;
  const description = isAccount
    ? notes
    : walletMoveDescription(entry.legs[0].type, entry.names[entry.assets.assetId], notes);
  const transaction = await tx.transaction.update({
    where: { id: entry.transaction.id },
    data: { amount: decimal, date, description, category },
  });
  return { ...transaction, amount: Number(transaction.amount) };
}

/** Removes an entry that touches an asset and gives every balance back. */
export async function deleteAssetEntry(tx: Db, userId: string, ref: AssetEntryRef) {
  const entry = await loadEntry(tx, userId, ref);
  await applyEffects(tx, userId, removeEffects(entry.kind, entry.amount, entry.assets), entry.names);
  await tx.assetTransfer.deleteMany({ where: { id: { in: entry.legs.map((leg) => leg.id) } } });
  if (entry.transaction) await tx.transaction.delete({ where: { id: entry.transaction.id } });
}

export type AssetHistoryItem = {
  id: string;
  type: "DEPOSIT" | "WITHDRAW";
  amount: number;
  createdAt: Date;
  kind: AssetEntryKind | null;
  editable: boolean;
  /** What the row is, e.g. the category, "Dari dompet", "Ke GoPay". */
  label: string;
  notes: string;
  category: string | null;
};

/** The newest rows of one asset, each with whether it can be changed. Null when the asset is not the user's. */
export async function listAssetHistory(db: Db, userId: string, assetId: string, take = 50): Promise<AssetHistoryItem[] | null> {
  const asset = await db.asset.findFirst({ where: { id: assetId, userId }, select: { id: true } });
  if (!asset) return null;
  const rows = await db.assetTransfer.findMany({
    where: { assetId },
    orderBy: { createdAt: "desc" },
    take,
    include: { transaction: { select: { source: true, type: true, category: true, description: true } } },
  });
  const groupIds = [...new Set(rows.map((row) => row.groupId).filter((id): id is string => Boolean(id)))];
  const legs = groupIds.length
    ? await db.assetTransfer.findMany({ where: { groupId: { in: groupIds }, asset: { userId } }, select: { id: true, groupId: true, asset: { select: { name: true } } } })
    : [];
  return rows.map((row) => {
    const group = row.groupId && !row.transactionId ? legs.filter((leg) => leg.groupId === row.groupId) : [];
    const kind = entryKind({ source: row.transaction?.source, type: row.transaction?.type, transferType: row.type, grouped: group.length === 2 });
    const other = group.find((leg) => leg.id !== row.id)?.asset.name;
    const isAccount = kind === "ACCOUNT_INCOME" || kind === "ACCOUNT_EXPENSE";
    const label = isAccount ? row.transaction?.category ?? "Transaksi"
      : kind === "WALLET_TO_ASSET" ? "Dari dompet"
      : kind === "ASSET_TO_WALLET" ? "Ke dompet"
      : kind === "BETWEEN" ? `${row.type === "WITHDRAW" ? "Ke" : "Dari"} ${other}`
      : row.notes || (row.type === "DEPOSIT" ? "Dana masuk" : "Dana keluar");
    return {
      id: row.id,
      type: row.type,
      amount: Number(row.amount),
      createdAt: row.createdAt,
      kind,
      editable: kind !== null,
      label,
      notes: isAccount ? row.transaction?.description ?? "" : row.notes ?? "",
      category: isAccount ? row.transaction?.category ?? null : null,
    };
  });
}
