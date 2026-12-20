"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function FinanceResetSettings() {
  const [confirmationText, setConfirmationText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function resetFinances(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmationText !== "RESET KEUANGAN" || busy) return;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/finance/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "RESET_KEUANGAN" }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Data keuangan belum bisa direset.");

      setMessage("Semua data keuangan sudah dihapus. Profil dan akun tetap tersedia.");
      setConfirmationText("");
      window.location.reload();
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Data keuangan belum bisa direset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-4 rounded-xl border border-red-200 dark:border-red-900">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl p-4 text-sm font-bold text-red-800 dark:text-red-300">
        <AlertTriangle size={18} />
        Reset seluruh data keuangan
      </summary>
      <div className="border-t border-red-100 p-4 dark:border-red-900">
        <p className="text-sm leading-6 text-slate-700 dark:text-slate-300">
          Menghapus transaksi, aset, target tabungan, utang/piutang, anggaran, tagihan rutin, dan notifikasi keuangan. Akun, profil, nomor WhatsApp, serta pengaturan tampilan tetap ada.
        </p>
        <form onSubmit={(event) => void resetFinances(event)} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold">
            Ketik <span className="font-black text-red-700 dark:text-red-300">RESET KEUANGAN</span> untuk mengonfirmasi
            <input
              type="text"
              autoComplete="off"
              required
              value={confirmationText}
              onChange={(event) => setConfirmationText(event.target.value)}
              className="mt-1 w-full rounded-xl border border-red-200 bg-white p-3 font-normal dark:border-red-900 dark:bg-slate-950"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          {message && <p role="status" className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{message}</p>}
          <button
            disabled={busy || confirmationText !== "RESET KEUANGAN"}
            className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw size={16} />
            {busy ? "Mereset..." : "Reset semua data keuangan"}
          </button>
        </form>
      </div>
    </details>
  );
}
