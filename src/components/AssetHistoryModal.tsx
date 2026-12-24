"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, History, Lock, Pencil, Save, Trash2 } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatAppDate, getAppDateKey } from "@/lib/datetime";
import { Alert, EmptyState, Field, Modal, Skeleton, buttonClass, fieldClass } from "@/components/ui";
import { AmountInput } from "@/components/AmountInput";

/** One row of GET /api/assets/[id]/history. */
export type AssetHistoryItem = {
  id: string;
  type: "DEPOSIT" | "WITHDRAW";
  amount: number;
  createdAt: string;
  kind: "ACCOUNT_INCOME" | "ACCOUNT_EXPENSE" | "WALLET_TO_ASSET" | "ASSET_TO_WALLET" | "BETWEEN" | null;
  editable: boolean;
  label: string;
  notes: string;
  category: string | null;
};

const KIND_LABEL: Record<NonNullable<AssetHistoryItem["kind"]>, string> = {
  ACCOUNT_INCOME: "Pemasukan ke aset",
  ACCOUNT_EXPENSE: "Pengeluaran dari aset",
  WALLET_TO_ASSET: "Pindah dari dompet",
  ASSET_TO_WALLET: "Tarik ke dompet",
  BETWEEN: "Pindah antar aset",
};

/** An asset's history: tap a row to edit or delete it; balances follow on the server. */
export function AssetHistoryModal({ asset, onClose, onChanged }: { asset: { id: string; name: string }; onClose: () => void; onChanged: () => void }) {
  const [items, setItems] = useState<AssetHistoryItem[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<AssetHistoryItem | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(`/api/assets/${asset.id}/history`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Riwayat aset belum bisa dimuat.");
      setItems(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Riwayat aset belum bisa dimuat.");
      setItems([]);
    }
  }, [asset.id]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  if (open) {
    return (
      <AssetEntryModal
        item={open}
        assetName={asset.name}
        onClose={() => setOpen(null)}
        onChanged={() => { setOpen(null); setItems(null); void load(); onChanged(); }}
      />
    );
  }

  return (
    <Modal title={`Riwayat ${asset.name}`} description="50 catatan terakhir. Ketuk untuk mengubah atau menghapus." onClose={onClose}
      footer={<button type="button" onClick={onClose} className={buttonClass("primary")}>Tutup</button>}>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {items === null ? (
        <div className="space-y-2"><Skeleton className="h-14"/><Skeleton className="h-14"/><Skeleton className="h-14"/></div>
      ) : items.length ? (
        <ul className="divide-y divide-slate-100 dark:divide-white/5">
          {items.map((item) => {
            const incoming = item.type === "DEPOSIT";
            return (
              <li key={item.id}>
                <button type="button" onClick={() => setOpen(item)} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${incoming ? "bg-teal-50 text-teal-700 dark:bg-teal-300/15 dark:text-teal-300" : "bg-red-50 text-red-600 dark:bg-red-400/15 dark:text-red-300"}`}>
                    {incoming ? <ArrowDownLeft size={16}/> : <ArrowUpRight size={16}/>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      <span className="truncate">{item.label}</span>
                      {!item.editable && <Lock size={12} aria-label="Tidak bisa diubah" className="shrink-0 text-slate-400"/>}
                    </span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                      {formatAppDate(item.createdAt, { day: "numeric", month: "short", year: "numeric" })}{item.notes && item.notes !== item.label ? ` · ${item.notes}` : ""}
                    </span>
                  </span>
                  <span className={`whitespace-nowrap text-sm font-extrabold tabular-nums ${incoming ? "text-teal-700 dark:text-teal-300" : ""}`}>
                    {incoming ? "+" : "−"}{formatRupiah(item.amount)}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-slate-400"/>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <EmptyState icon={History} title="Belum ada riwayat" description="Dana yang masuk atau keluar dari aset ini akan muncul di sini."/>}
    </Modal>
  );
}

function AssetEntryModal({ item, assetName, onClose, onChanged }: { item: AssetHistoryItem; assetName: string; onClose: () => void; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(String(item.amount));
  const [date, setDate] = useState(getAppDateKey(new Date(item.createdAt)));
  const [notes, setNotes] = useState(item.notes);
  const [category, setCategory] = useState(item.category ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isAccount = item.kind === "ACCOUNT_INCOME" || item.kind === "ACCOUNT_EXPENSE";
  const incoming = item.type === "DEPOSIT";

  async function send(method: "PATCH" | "DELETE") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/assets/transfers/${item.id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "PATCH"
          ? JSON.stringify({ amount: Number(amount), date, description: notes, ...(isAccount ? { category } : {}) })
          : undefined,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perubahan belum tersimpan.");
      onChanged();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Perubahan belum tersimpan.");
      setBusy(false);
    }
  }

  function remove() {
    if (window.confirm("Hapus catatan ini? Saldo aset dan dompet akan dikembalikan.")) void send("DELETE");
  }

  const footer = editing ? <>
    <button type="button" onClick={() => { setEditing(false); setError(""); }} className={buttonClass("secondary")}>Batal</button>
    <button type="button" disabled={busy || Number(amount) <= 0 || !date || (isAccount && !category.trim())} onClick={() => void send("PATCH")} className={buttonClass("primary")}>
      <Save size={16}/>{busy ? "Menyimpan…" : "Simpan perubahan"}
    </button>
  </> : <>
    {item.editable && <button type="button" disabled={busy} onClick={remove} className={buttonClass("ghost", "md", "mr-auto text-red-600 dark:text-red-300")}><Trash2 size={16}/>Hapus</button>}
    {item.editable && <button type="button" disabled={busy} onClick={() => setEditing(true)} className={buttonClass("secondary")}><Pencil size={15}/>Edit</button>}
    <button type="button" onClick={onClose} className={buttonClass("primary")}>Kembali</button>
  </>;

  return (
    <Modal title={editing ? "Edit catatan aset" : item.label} description={item.kind ? `${KIND_LABEL[item.kind]} · ${assetName}` : assetName} onClose={onClose} footer={footer}>
      {editing ? (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nominal"><AmountInput min={1} value={amount} onValueChange={setAmount} placeholder="0" className={fieldClass}/></Field>
          <Field label="Tanggal"><input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass}/></Field>
          {isAccount && <Field label="Kategori" className="col-span-2"><input value={category} onChange={(event) => setCategory(event.target.value)} className={fieldClass}/></Field>}
          <Field label="Catatan" className="col-span-2"><input value={notes} maxLength={200} onChange={(event) => setNotes(event.target.value)} className={fieldClass}/></Field>
          <p className="col-span-2 text-xs text-slate-500 dark:text-slate-400">Saldo aset{item.kind === "WALLET_TO_ASSET" || item.kind === "ASSET_TO_WALLET" ? " dan dompet" : ""} ikut disesuaikan. Untuk mengganti jenis atau aset, hapus lalu catat ulang.</p>
        </div>
      ) : (
        <div>
          <p className={`text-3xl font-black tabular-nums ${incoming ? "text-teal-700 dark:text-teal-300" : ""}`}>{incoming ? "+" : "−"}{formatRupiah(item.amount)}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{formatAppDate(item.createdAt, { dateStyle: "full", timeStyle: "short" })}</p>
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 dark:bg-white/5">{item.notes || "Tidak ada catatan tambahan."}</p>
          {!item.editable && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Catatan ini terhubung ke tabungan atau dicatat sebelum fitur edit ada, jadi tidak bisa diubah di sini.</p>}
        </div>
      )}
      {error && <Alert tone="error" className="mt-4">{error}</Alert>}
    </Modal>
  );
}
