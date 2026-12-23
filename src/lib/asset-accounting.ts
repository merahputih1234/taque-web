import { Prisma } from "@prisma/client";
import { parseAppDateAtCurrentTime } from "@/lib/datetime";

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
  tx: Prisma.TransactionClient,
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
  await tx.assetTransfer.create({
    data: {
      assetId: input.assetId,
      type: input.type === "INCOME" ? "DEPOSIT" : "WITHDRAW",
      amount,
      notes: input.description,
      createdAt: date,
    },
  });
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
  const updatedAsset = await tx.asset.findUniqueOrThrow({ where: { id: input.assetId } });
  return {
    asset: { ...updatedAsset, balance: Number(updatedAsset.balance) },
    transaction: { ...transaction, amount: Number(transaction.amount) },
  };
}

export async function transferBetweenAssets(
  tx: Prisma.TransactionClient,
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
  await tx.assetTransfer.createMany({
    data: [
      { assetId: input.fromAssetId, type: "WITHDRAW", amount, notes: input.notes, createdAt: transferAt },
      { assetId: input.toAssetId, type: "DEPOSIT", amount, notes: input.notes, createdAt: transferAt },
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
  tx: Prisma.TransactionClient,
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
  await tx.assetTransfer.create({
    data: { assetId: input.assetId, type: input.type, amount, notes: input.notes, createdAt: transferAt },
  });
  await tx.transaction.create({
    data: {
      userId,
      type: input.type === "DEPOSIT" ? "EXPENSE" : "INCOME",
      category: "Transfer aset",
      amount,
      date: transferAt,
      description: `${input.type === "DEPOSIT" ? "Pindah ke" : "Tarik dari"} ${asset.name}${input.notes ? ` · ${input.notes}` : ""}`,
      source: "ASSET",
      isRead: true,
    },
  });
  const updatedAsset = await tx.asset.findUniqueOrThrow({ where: { id: input.assetId } });
  return { ...updatedAsset, balance: Number(updatedAsset.balance) };
}
