"use client";

import { useCallback, useEffect, useState } from "react";
import { deleteOfflineTransaction, getOfflineTransactions, retryOfflineTransaction, syncOfflineTransactions, type OfflineTransactionEntry } from "@/lib/offline-transaction-queue";
import { AmountInput } from "@/components/AmountInput";

export default function OfflineSupport({ userId }: { userId: string }) {
  const [queued, setQueued] = useState(0);
  const [needsReview, setNeedsReview] = useState(0);
  const [serviceWorkerError, setServiceWorkerError] = useState("");
  const [entries, setEntries] = useState<OfflineTransactionEntry[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reviewError, setReviewError] = useState("");

  const refresh = useCallback(async () => {
    const entries = await getOfflineTransactions();
    const ownEntries = entries.filter((entry) => entry.ownerId === userId);
    setEntries(ownEntries);
    setAmounts((current) => Object.fromEntries(ownEntries.map((entry) => [
      entry.clientRequestId,
      current[entry.clientRequestId] ?? String(entry.payload.amount),
    ])));
    setQueued(ownEntries.filter((entry) => entry.status === "queued").length);
    setNeedsReview(ownEntries.filter((entry) => entry.status === "needs-review").length);
  }, [userId]);

  const sync = useCallback(async () => {
    if (!navigator.onLine) return;
    await syncOfflineTransactions(userId);
    await refresh();
  }, [refresh, userId]);

  async function retry(entry: OfflineTransactionEntry, overrideBudget: boolean) {
    const amount = Number(amounts[entry.clientRequestId]);
    if (!Number.isFinite(amount) || amount <= 0) {
      setReviewError("Masukkan nominal lebih besar dari nol sebelum mencoba lagi.");
      return;
    }
    setReviewError("");
    await retryOfflineTransaction(entry, amount, overrideBudget);
    await sync();
  }

  async function discard(clientRequestId: string) {
    await deleteOfflineTransaction(clientRequestId);
    await refresh();
  }

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        setServiceWorkerError("PWA belum bisa disiapkan di perangkat ini.");
      });
    }
    const update = () => { void refresh(); };
    const handleOnline = () => { void sync(); };
    window.addEventListener("online", handleOnline);
    window.addEventListener("taque:offline-queue-change", update);
    void Promise.resolve().then(sync);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("taque:offline-queue-change", update);
    };
  }, [refresh, sync]);

  if (!queued && !needsReview && !serviceWorkerError) return null;
  return (
    <aside aria-live="polite" className="fixed left-3 right-3 top-3 z-50 mx-auto max-h-[45vh] max-w-xl overflow-y-auto rounded-xl border border-blue-200 bg-white p-3 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900">
      {serviceWorkerError && <p role="status">{serviceWorkerError}</p>}
      {queued > 0 && <p role="status">{queued} transaksi tersimpan di perangkat dan menunggu koneksi untuk disinkronkan.</p>}
      {needsReview > 0 && <p role="alert" className="text-amber-800 dark:text-amber-200">{needsReview} transaksi offline perlu diperiksa sebelum dicatat.</p>}
      {reviewError && <p role="alert" className="mt-2 text-red-700">{reviewError}</p>}
      {entries.filter((entry) => entry.status === "needs-review").map((entry) => (
        <div key={entry.clientRequestId} className="mt-2 rounded-lg bg-amber-50 p-3 dark:bg-amber-950/40">
          <p className="font-bold">{entry.payload.category} · {entry.error}</p>
          <label className="mt-2 block text-xs font-semibold">Nominal transaksi
            <AmountInput
              aria-label={`Nominal ${entry.payload.category}`}
              min={1}
              allowDecimal
              value={amounts[entry.clientRequestId] ?? entry.payload.amount}
              onValueChange={(value) => setAmounts((current) => ({ ...current, [entry.clientRequestId]: value }))}
              className="mt-1 w-full rounded-lg border border-amber-200 bg-white p-2 text-sm dark:bg-slate-900"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => void retry(entry, false)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white">Coba lagi</button>
            {entry.payload.type === "EXPENSE" && <button type="button" onClick={() => void retry(entry, true)} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white">Tetap catat</button>}
            <button type="button" onClick={() => void discard(entry.clientRequestId)} className="rounded-lg px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-200">Buang antrean</button>
          </div>
        </div>
      ))}
    </aside>
  );
}
