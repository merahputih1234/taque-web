// Money moved between the user's own places (wallet, assets, savings, credits) is neither income nor expense.
// Totals, budgets, recaps, reports and alerts leave these rows out; wallet and asset balances still count them.
// No "@/" imports: the node test runner loads notice-rules.ts, which imports this file.
import type { Prisma } from "@prisma/client";

/** Spread into a transaction `where` to keep only real income and expense. */
export const NOT_INTERNAL_MOVE = {
  NOT: {
    OR: [
      { source: { in: ["ASSET", "SAVINGS", "CREDIT"] } },
      // A savings deposit or withdrawal paid from an asset (api/savings/[id]/transfer). It has no
      // asset-history link, so an account entry the user wrote and labelled "Tabungan" still counts.
      { source: "ACCOUNT", category: "Tabungan", assetTransfer: { is: null } },
    ],
  },
} satisfies Prisma.TransactionWhereInput;

/** The same rule for one row, where the asset link is not loaded. */
export function isInternalTransaction(row: { source: string; category: string }) {
  if (row.source === "SAVINGS" || row.source === "ASSET" || row.source === "CREDIT") return true;
  return row.source === "ACCOUNT" && row.category === "Tabungan";
}
