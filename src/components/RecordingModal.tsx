"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Camera, LoaderCircle, Send, X } from "lucide-react";
import { parseRupiah } from "@/lib/format";
import { getAppDateKey, getAppTimeKey, parseAppDateTime } from "@/lib/datetime";
import { saveOfflineTransaction } from "@/lib/offline-transaction-queue";

type RecordingDraft = {
  type: "INCOME" | "EXPENSE";
  amount: number;
  date: string;
  time: string;
  category: string;
  description: string;
  source: "MANUAL" | "DYNA_AI" | "OCR";
  receiptType?: "PURCHASE" | "ATM_WITHDRAWAL" | "ATM_DEPOSIT" | "ASSET_TRANSFER" | "EWALLET_TOP_UP" | "INCOMING_TRANSFER" | "UNKNOWN";
  assetId?: string;
  sourceAssetId?: string;
  destinationAssetId?: string;
};

type AccountAsset = {
  id: string;
  name: string;
  category: "BANK_ACCOUNT" | "EWALLET" | string;
  providerCode: string | null;
};

export default function RecordingModal({
  mode,
  onClose,
  onSaved,
}: {
  mode: "manual" | "dyna" | "ocr";
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<RecordingDraft | null>(null);
  const [preview, setPreview] = useState("");
  const [budgetWarning, setBudgetWarning] = useState("");
  const [assets, setAssets] = useState<AccountAsset[]>([]);
  const requestId = useRef<string | null>(null);

  async function save(force = false) {
    if (!draft) return;
    setBusy(true);
    setError("");
    const clientRequestId = requestId.current ?? (requestId.current = globalThis.crypto.randomUUID());
    try {
      const date = parseAppDateTime(draft.date, draft.time).toISOString();
      const headers = { "Content-Type": "application/json" };
      let url = "/api/transactions";
      let body: Record<string, unknown> = { ...draft, date, overrideBudget: force, clientRequestId };
      if (draft.receiptType === "PURCHASE" || draft.receiptType === "INCOMING_TRANSFER") {
        if (!draft.assetId) throw new Error("Pilih rekening atau e-wallet sumber transaksi.");
        url = `/api/assets/${draft.assetId}/transaction`;
        body = {
          type: draft.receiptType === "PURCHASE" ? "EXPENSE" : "INCOME",
          amount: draft.amount,
          date,
          category: draft.receiptType === "PURCHASE" ? draft.category : "Transfer masuk",
          description: draft.description,
          overrideBudget: force,
        };
      } else if (draft.receiptType === "ATM_WITHDRAWAL" || draft.receiptType === "ATM_DEPOSIT") {
        if (!draft.assetId) throw new Error("Pilih rekening untuk transaksi ATM.");
        url = `/api/assets/${draft.assetId}/transfer`;
        body = {
          type: draft.receiptType === "ATM_WITHDRAWAL" ? "WITHDRAW" : "DEPOSIT",
          amount: draft.amount,
          date,
          notes: draft.description,
        };
      } else if (draft.receiptType === "ASSET_TRANSFER" || draft.receiptType === "EWALLET_TOP_UP") {
        if (!draft.sourceAssetId || !draft.destinationAssetId) throw new Error("Pilih rekening sumber dan tujuan.");
        url = "/api/assets/transfer";
        body = {
          fromAssetId: draft.sourceAssetId,
          toAssetId: draft.destinationAssetId,
          amount: draft.amount,
          date,
          notes: draft.description,
        };
      }
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (response.status === 409 && result.budgetWarning) {
        setBudgetWarning(result.error || "Transaksi ini melewati batas anggaran.");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Transaksi belum tersimpan. Coba lagi.");
      onSaved();
    } catch (saveError) {
      if (saveError instanceof TypeError && !force && draft.source === "MANUAL") {
        try {
          const ownerId = localStorage.getItem("taque-offline-owner");
          if (!ownerId) throw new Error("Buka kembali TaQue saat online sebelum menyimpan transaksi offline.");
          const date = parseAppDateTime(draft.date, draft.time).toISOString();
          await saveOfflineTransaction({
            clientRequestId,
            ownerId,
            status: "queued",
            createdAt: new Date().toISOString(),
            payload: { ...draft, source: "MANUAL", date, overrideBudget: false, clientRequestId, ownerId },
          });
          window.dispatchEvent(new Event("taque:offline-queue-change"));
          onSaved();
        } catch (queueError) {
          setError(queueError instanceof Error ? queueError.message : "Transaksi belum masuk antrean offline.");
        }
      } else {
        setError(saveError instanceof Error ? saveError.message : "Transaksi belum tersimpan. Coba lagi.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function parseDyna() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai/dyna-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Dyna belum bisa memahami catatan itu. Coba tulis jumlah dan keperluannya.");
      if (result.kind !== "transaction") throw new Error("Di sini Dyna khusus mencatat transaksi. Untuk pertanyaan keuangan, buka Chat Dyna.");
      setDraft({
        type: result.type,
        amount: result.amount,
        date: result.date,
        time: getAppTimeKey(),
        category: result.category || "Lainnya",
        description: result.description || message,
        source: "DYNA_AI",
      });
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Catatanmu belum bisa dibaca. Coba lagi, ya.");
    } finally {
      setBusy(false);
    }
  }

  async function scan(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Ukuran foto maksimal 5 MB.");
      return;
    }
    setBusy(true);
    setError("");
    setPreview(URL.createObjectURL(file));
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await fetch("/api/ocr/receipt", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Struk belum bisa dibaca. Coba foto yang lebih jelas.");
      const assetsResponse = await fetch("/api/assets", { cache: "no-store" });
      const accountAssets = await assetsResponse.json();
      if (!assetsResponse.ok || !Array.isArray(accountAssets)) {
        throw new Error(accountAssets.error || "Daftar rekening belum bisa dimuat. Coba lagi.");
      }
      const financialAssets = accountAssets.filter((asset: AccountAsset) =>
        asset.category === "BANK_ACCOUNT" || asset.category === "EWALLET",
      ) as AccountAsset[];
      setAssets(financialAssets);
      const sourceCode = result.paymentProviderCode || result.sourceProviderCode;
      const sourceAsset = financialAssets.find((asset) => asset.providerCode === sourceCode);
      const destinationAsset = financialAssets.find((asset) => asset.providerCode === result.destinationProviderCode);
      setDraft({
        type: result.receiptType === "INCOMING_TRANSFER" || result.receiptType === "ATM_DEPOSIT" ? "INCOME" : "EXPENSE",
        amount: result.amount ?? 0,
        date: result.transaction_date || getAppDateKey(),
        time: result.transaction_time || getAppTimeKey(),
        category: result.suggested_category || "Belanja",
        description: result.merchant || result.raw_text || "Pembelian",
        source: "OCR",
        receiptType: result.receiptType || "UNKNOWN",
        assetId: sourceAsset?.id || destinationAsset?.id || "",
        sourceAssetId: sourceAsset?.id || "",
        destinationAssetId: destinationAsset?.id || "",
      });
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : "Struk belum bisa dibaca. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
      <div className="glass-panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 dark:bg-slate-900">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-bold">{mode === "manual" ? "Catat Manual" : mode === "dyna" ? "Dyna AI" : "Scan Struk"}</h3>
          <button type="button" onClick={onClose} aria-label="Tutup">
            <X />
          </button>
        </div>

        {error && <div className="glass-panel glass-tint-rose mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {mode === "manual" && !draft && (
          <ManualDraft onCreate={(item) => setDraft({ ...item, time: getAppTimeKey(), source: "MANUAL" })} />
        )}
        {mode === "dyna" && !draft && (
          <div>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder='Contoh: "tgl 8 beli baso 15k"'
              className="min-h-28 w-full rounded-xl border border-slate-200 p-3 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <p className="mt-2 text-xs text-slate-500">Dyna khusus urusan keuangan. Jatah 35 pesan per hari dipakai bersama Chat Dyna.</p>
            <button
              type="button"
              disabled={busy || message.trim().length < 2}
              onClick={() => void parseDyna()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-semibold text-white disabled:opacity-50"
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Send size={18} />}
              {busy ? "Dyna membaca..." : "Periksa catatan"}
            </button>
          </div>
        )}
        {mode === "ocr" && !draft && (
          <div>
            <label className="glass-panel glass-tint-violet grid min-h-44 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-slate-300 text-slate-500">
              {preview ? (
                <Image src={preview} alt="Pratinjau struk" width={800} height={600} unoptimized className="max-h-72 rounded-xl object-contain" />
              ) : (
                <span className="text-center">
                  <Camera className="mx-auto mb-2" />
                  <b>Pilih atau ambil foto struk</b>
                  <small className="block">JPG, PNG, WEBP • maks. 5 MB</small>
                </span>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="hidden"
                onChange={(event) => void scan(event.target.files?.[0])}
              />
            </label>
            {busy && <p className="mt-3 text-center text-sm text-blue-600">Sedang membaca struk...</p>}
          </div>
        )}
        {draft && (
          <div className="space-y-3">
            {!(mode === "ocr" && draft.receiptType && draft.receiptType !== "UNKNOWN") && <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDraft({ ...draft, type: "EXPENSE" })}
                className={`rounded-xl py-3 font-semibold ${draft.type === "EXPENSE" ? "bg-blue-600 text-white" : "bg-slate-100"}`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, type: "INCOME" })}
                className={`rounded-xl py-3 font-semibold ${draft.type === "INCOME" ? "bg-blue-600 text-white" : "bg-slate-100"}`}
              >
                Pemasukan
              </button>
            </div>}
            {(!draft.receiptType || ["PURCHASE", "INCOMING_TRANSFER", "UNKNOWN"].includes(draft.receiptType)) && <input
              value={draft.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              className="w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950"
              placeholder="Kategori"
            />}
            <input
              type="number"
              value={draft.amount || ""}
              onChange={(event) => setDraft({ ...draft, amount: parseRupiah(event.target.value) })}
              className="w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950"
              placeholder="Nominal"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold">
                Tanggal
                <input
                  type="date"
                  value={draft.date}
                  onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal dark:bg-slate-950"
                />
              </label>
              <label className="text-sm font-semibold">
                Jam (WIB)
                <input
                  type="time"
                  value={draft.time}
                  onChange={(event) => setDraft({ ...draft, time: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal dark:bg-slate-950"
                />
              </label>
            </div>
            {mode === "ocr" && (
              <>
                <p className="text-xs text-slate-500">Jam diisi dari struk; jika tidak terbaca, TaQue memakai waktu WIB saat ini. Periksa hasil OCR sebelum menyimpan.</p>
                {["PURCHASE", "INCOMING_TRANSFER", "ATM_WITHDRAWAL", "ATM_DEPOSIT"].includes(draft.receiptType || "") && (
                  <label className="block text-sm font-semibold">
                    Rekening atau e-wallet
                    <select
                      value={draft.assetId || ""}
                      onChange={(event) => setDraft({ ...draft, assetId: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">Pilih aset</option>
                      {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
                    </select>
                  </label>
                )}
                {["ASSET_TRANSFER", "EWALLET_TOP_UP"].includes(draft.receiptType || "") && (
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-sm font-semibold">
                      Dari
                      <select value={draft.sourceAssetId || ""} onChange={(event) => setDraft({ ...draft, sourceAssetId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal dark:border-slate-700 dark:bg-slate-950">
                        <option value="">Pilih aset</option>
                        {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
                      </select>
                    </label>
                    <label className="text-sm font-semibold">
                      Ke
                      <select value={draft.destinationAssetId || ""} onChange={(event) => setDraft({ ...draft, destinationAssetId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 font-normal dark:border-slate-700 dark:bg-slate-950">
                        <option value="">Pilih aset</option>
                        {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
                      </select>
                    </label>
                  </div>
                )}
                {draft.receiptType && draft.receiptType !== "UNKNOWN" && (
                  <p className="glass-panel glass-tint-violet rounded-xl bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                    {draft.receiptType === "PURCHASE" ? "Pembelian akan dicatat dari rekening dan tidak mengurangi saldo dompet."
                      : draft.receiptType === "INCOMING_TRANSFER" ? "Pemasukan akan menambah saldo rekening, bukan saldo dompet."
                        : draft.receiptType === "ATM_WITHDRAWAL" ? "Tarik tunai akan memindahkan saldo rekening ke dompet."
                          : draft.receiptType === "ATM_DEPOSIT" ? "Setor tunai akan memindahkan saldo dompet ke rekening."
                            : "Transfer hanya mengubah saldo aset sumber dan tujuan, tanpa dihitung sebagai pemasukan atau pengeluaran."}
                  </p>
                )}
              </>
            )}
            <textarea
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              className="min-h-20 w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950"
              placeholder="Catatan"
            />
            {budgetWarning && (
              <div className="glass-panel glass-tint-amber rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <b>Melewati batas anggaran</b>
                <p className="mt-1">{budgetWarning} Kamu bisa mengubah nominal atau tetap mencatat.</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void save(true)}
                  className="mt-3 rounded-lg bg-amber-500 px-3 py-2 font-bold text-white disabled:opacity-50"
                >
                  Tetap catat transaksi
                </button>
              </div>
            )}
            <button
              type="button"
              disabled={
                busy
                || draft.amount <= 0
                || ((!draft.receiptType || ["PURCHASE", "INCOMING_TRANSFER", "UNKNOWN"].includes(draft.receiptType)) && !draft.category)
                || (["PURCHASE", "INCOMING_TRANSFER", "ATM_WITHDRAWAL", "ATM_DEPOSIT"].includes(draft.receiptType || "") && !draft.assetId)
                || (["ASSET_TRANSFER", "EWALLET_TOP_UP"].includes(draft.receiptType || "") && (!draft.sourceAssetId || !draft.destinationAssetId || draft.sourceAssetId === draft.destinationAssetId))
              }
              onClick={() => void save()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-semibold text-white disabled:opacity-50"
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Send size={18} />}
              Simpan transaksi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ManualDraft({
  onCreate,
}: {
  onCreate: (draft: { type: "INCOME" | "EXPENSE"; amount: number; date: string; category: string; description: string }) => void;
}) {
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getAppDateKey());
  const [category, setCategory] = useState("Makan");
  const [description, setDescription] = useState("");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setType("EXPENSE")}
          className={`rounded-xl py-3 font-semibold ${type === "EXPENSE" ? "bg-red-600 text-white" : "bg-slate-100"}`}
        >
          Pengeluaran
        </button>
        <button
          type="button"
          onClick={() => setType("INCOME")}
          className={`rounded-xl py-3 font-semibold ${type === "INCOME" ? "bg-emerald-600 text-white" : "bg-slate-100"}`}
        >
          Pemasukan
        </button>
      </div>
      <input value={category} onChange={(event) => setCategory(event.target.value)} className="w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950" placeholder="Kategori" />
      <input type="text" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} className="w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950" placeholder="Nominal, mis. 15000" />
      <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950" />
      <textarea value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-20 w-full rounded-xl border border-slate-200 p-3 dark:bg-slate-950" placeholder="Catatan" />
      <button
        type="button"
        disabled={parseRupiah(amount) <= 0 || !category}
        onClick={() => onCreate({ type, amount: parseRupiah(amount), date, category, description })}
        className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white disabled:opacity-50"
      >
        Periksa catatan
      </button>
    </div>
  );
}
