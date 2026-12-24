-- AlterTable
ALTER TABLE "asset_transfers" ADD COLUMN     "groupId" TEXT,
ADD COLUMN     "transactionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "asset_transfers_transactionId_key" ON "asset_transfers"("transactionId");

-- CreateIndex
CREATE INDEX "asset_transfers_groupId_idx" ON "asset_transfers"("groupId");

-- AddForeignKey
ALTER TABLE "asset_transfers" ADD CONSTRAINT "asset_transfers_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: link existing asset rows to their wallet-history row when exactly
-- one of each matches (same user, amount, timestamp, and type pairing).
-- Rows that do not match stay unlinked and read-only.
WITH pairs AS (
  SELECT at."id" AS transfer_id, t."id" AS transaction_id
  FROM "asset_transfers" at
  JOIN "assets" a ON a."id" = at."assetId"
  JOIN "transactions" t
    ON t."userId" = a."userId" AND t."amount" = at."amount" AND t."date" = at."createdAt"
  WHERE (
      t."source" = 'ACCOUNT' AND at."notes" = t."description"
      AND ((t."type" = 'INCOME' AND at."type" = 'DEPOSIT') OR (t."type" = 'EXPENSE' AND at."type" = 'WITHDRAW'))
    ) OR (
      t."source" = 'ASSET' AND t."description" LIKE '%' || a."name" || '%'
      AND ((t."type" = 'EXPENSE' AND at."type" = 'DEPOSIT') OR (t."type" = 'INCOME' AND at."type" = 'WITHDRAW'))
    )
), unique_pairs AS (
  SELECT p.transfer_id, p.transaction_id FROM pairs p
  WHERE (SELECT count(*) FROM pairs q WHERE q.transfer_id = p.transfer_id) = 1
    AND (SELECT count(*) FROM pairs q WHERE q.transaction_id = p.transaction_id) = 1
)
UPDATE "asset_transfers" at SET "transactionId" = u.transaction_id
FROM unique_pairs u WHERE at."id" = u.transfer_id;

-- Backfill: the two legs of a move between assets share a groupId.
WITH legs AS (
  SELECT at."id", at."type", at."amount", at."createdAt", COALESCE(at."notes", '') AS notes, a."userId", at."assetId"
  FROM "asset_transfers" at JOIN "assets" a ON a."id" = at."assetId"
  WHERE at."transactionId" IS NULL
), pairs AS (
  SELECT w."id" AS out_id, d."id" AS in_id
  FROM legs w JOIN legs d
    ON w."userId" = d."userId" AND w."type" = 'WITHDRAW' AND d."type" = 'DEPOSIT'
   AND w."amount" = d."amount" AND w."createdAt" = d."createdAt" AND w.notes = d.notes
   AND w."assetId" <> d."assetId"
), unique_pairs AS (
  SELECT p.out_id, p.in_id FROM pairs p
  WHERE (SELECT count(*) FROM pairs q WHERE q.out_id = p.out_id) = 1
    AND (SELECT count(*) FROM pairs q WHERE q.in_id = p.in_id) = 1
)
UPDATE "asset_transfers" at SET "groupId" = 'legacy_' || u.out_id
FROM unique_pairs u WHERE at."id" IN (u.out_id, u.in_id);
