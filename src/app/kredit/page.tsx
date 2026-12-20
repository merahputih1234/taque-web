"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatAppDate } from "@/lib/datetime";

type Payment = { id: string; amount: number; paidAt: string; notes?: string | null };
type Credit = {
  id: string;
  type: "RECEIVABLE" | "DEBT";
  title: string;
  personName: string;
  personWa?: string | null;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: string;
  isSplitBill: boolean;
  payments: Payment[];
};
type View = "RECEIVABLE" | "DEBT" | "SPLIT";

export default function KreditPage() {
  const [items, setItems] = useState<Credit[]>([]);
  const [tab, setTab] = useState<View>("RECEIVABLE");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [splitBill, setSplitBill] = useState(false);
  const [creditType, setCreditType] = useState<"RECEIVABLE" | "DEBT">("RECEIVABLE");

  async function load() {
    try {
      const response = await fetch("/api/credits");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Daftar tagihan belum bisa dimuat. Coba lagi.");
      setItems(result);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Daftar tagihan belum bisa dimuat. Coba lagi.");
    }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const participants = String(data.get("participants") || "").split(",").map((name) => name.trim()).filter(Boolean);
    const body = {
      type: splitBill ? "RECEIVABLE" : creditType,
      title: String(data.get("title")),
      personName: splitBill ? participants.join(", ") : String(data.get("personName")),
      personWa: String(data.get("personWa") || ""),
      totalAmount: Number(data.get("totalAmount")),
      dueDate: String(data.get("dueDate")),
      isSplitBill: splitBill,
      participants,
      notes: String(data.get("notes") || ""),
    };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/credits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tagihan belum tersimpan. Coba lagi.");
      setOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tagihan belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function addPayment(event: React.FormEvent<HTMLFormElement>, credit: Credit) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/credits/${credit.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(data.get("amount")), notes: String(data.get("notes") || "") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Cicilan belum tersimpan. Coba lagi.");
      setPaymentId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cicilan belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const receivable = items.filter((item) => item.type === "RECEIVABLE").reduce((sum, item) => sum + item.totalAmount - item.paidAmount, 0);
  const debt = items.filter((item) => item.type === "DEBT").reduce((sum, item) => sum + item.totalAmount - item.paidAmount, 0);
  const filtered = tab === "SPLIT" ? items.filter((item) => item.isSplitBill) : items.filter((item) => item.type === tab);

  return (
    <main className="mx-auto min-h-screen max-w-5xl bg-blue-50/60 p-4 pb-24 dark:bg-slate-950 sm:p-6">
      <Link href="/dompet" className="text-sm font-semibold text-blue-700">← Dashboard</Link>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div><p className="text-sm font-semibold text-blue-600">Kelola tagihan</p><h1 className="text-2xl font-black">Utang & Piutang</h1></div>
        <button onClick={() => setOpen(true)} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm">+ Tambah</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <Card title="Saldo bersih" value={formatRupiah(receivable - debt)} />
        <Card title="Piutang belum lunas" value={formatRupiah(receivable)} />
        <Card title="Utang belum lunas" value={formatRupiah(debt)} />
      </section>
      <div className="mt-6 flex gap-2 overflow-x-auto">
        {([["RECEIVABLE", "Piutang"], ["DEBT", "Utang"], ["SPLIT", "Bagi tagihan"]] as const).map(([value, label]) => (
          <button key={value} onClick={() => setTab(value)} className={`shrink-0 rounded-xl px-4 py-2 text-sm font-bold ${tab === value ? "bg-blue-600 text-white" : "bg-white text-slate-600 ring-1 ring-blue-100 dark:bg-slate-900 dark:text-slate-300"}`}>{label}</button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {filtered.length ? filtered.map((item) => {
          const remaining = item.totalAmount - item.paidAmount;
          const phone = item.personWa?.replace(/\D/g, "").replace(/^0/, "62");
          const reminder = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hai ${item.personName}, mengingatkan tagihan ${item.title} sebesar ${formatRupiah(remaining)}. Terima kasih!`)}` : "";
          return <article key={item.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
            <div className="flex items-start justify-between gap-3">
              <div><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{item.title}</h2>{item.isSplitBill && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-700">Split bill</span>}</div><p className="mt-1 text-sm text-slate-500">{item.personName} · jatuh tempo {formatAppDate(item.dueDate, { dateStyle: "medium" })}</p></div>
              <strong className="shrink-0 text-right text-blue-700">{formatRupiah(remaining)}<span className="block text-xs font-medium text-slate-400">{item.status === "PAID" ? "Lunas" : item.paidAmount ? "Sebagian dibayar" : "Belum dibayar"}</span></strong>
            </div>
            {item.totalAmount > 0 && <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-50"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, item.paidAmount / item.totalAmount * 100)}%` }}/></div>}
            <p className="mt-1 text-xs text-slate-500">Terbayar {formatRupiah(item.paidAmount)} dari {formatRupiah(item.totalAmount)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {remaining > 0 && <button onClick={() => setPaymentId(paymentId === item.id ? null : item.id)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white">Catat cicilan</button>}
              {reminder && item.type === "RECEIVABLE" && remaining > 0 && <a href={reminder} target="_blank" rel="noreferrer" className="rounded-lg bg-sky-50 px-3 py-2 text-xs font-bold text-sky-700">Ingatkan WhatsApp</a>}
            </div>
            {paymentId === item.id && <form onSubmit={(event) => void addPayment(event, item)} className="mt-3 grid gap-2 rounded-xl bg-blue-50 p-3 sm:grid-cols-[1fr_1fr_auto] dark:bg-slate-800">
              <input name="amount" type="number" min="1" max={remaining} step="0.01" required placeholder="Nominal cicilan" className="min-w-0 rounded-lg border border-blue-100 bg-white p-2 text-sm dark:bg-slate-900"/>
              <input name="notes" placeholder="Catatan (opsional)" className="min-w-0 rounded-lg border border-blue-100 bg-white p-2 text-sm dark:bg-slate-900"/>
              <button disabled={busy} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Simpan</button>
            </form>}
            {!!item.payments?.length && <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-blue-700">Riwayat cicilan ({item.payments.length})</summary><ul className="mt-2 space-y-1 text-slate-500">{item.payments.map((payment) => <li key={payment.id} className="flex justify-between gap-2"><span>{formatAppDate(payment.paidAt, { dateStyle: "medium" })}{payment.notes ? ` · ${payment.notes}` : ""}</span><b>{formatRupiah(payment.amount)}</b></li>)}</ul></details>}
          </article>;
        }) : <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300"><CreditCard size={22}/></span>
          <h2 className="mt-3 font-extrabold text-slate-800 dark:text-slate-100">Belum ada data di sini</h2>
          <p className="mt-1 text-sm text-slate-500">Tambahkan utang, piutang, atau bagi tagihan bersama teman.</p>
          <button onClick={() => setOpen(true)} className="mt-4 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white">Tambah tagihan</button>
        </div>}
      </div>
      {open && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"><form onSubmit={(event) => void create(event)} className="my-auto w-full max-w-lg space-y-3 rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
        <h2 className="text-lg font-black">Tambah utang, piutang, atau split bill</h2>
        <label className="block text-sm font-semibold">Jenis
          <select name="type" value={creditType} onChange={(event) => setCreditType(event.target.value as "RECEIVABLE" | "DEBT")} className="mt-1 w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"><option value="RECEIVABLE">Piutang (orang berutang ke saya)</option><option value="DEBT">Utang (saya berutang)</option></select>
        </label>
        <input name="title" required placeholder="Judul tagihan" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/>
        {!splitBill && <input name="personName" required placeholder="Nama orang" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/>}
        {!splitBill && <input name="personWa" placeholder="Nomor WhatsApp (opsional)" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/>}
        <input name="totalAmount" required min="1" step="0.01" type="number" placeholder="Nominal (total untuk split bill)" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/>
        <input name="dueDate" required type="date" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/>
        <label className="flex items-center gap-2 text-sm font-semibold"><input name="isSplitBill" type="checkbox" checked={splitBill} onChange={(event) => { setSplitBill(event.target.checked); if (event.target.checked) setCreditType("RECEIVABLE"); }}/>Bagi tagihan rata ke teman-teman</label>
        {splitBill && <><p className="text-xs text-slate-500">Total tagihan dibagi rata menjadi piutang untuk setiap teman.</p><input name="participants" required placeholder="Nama teman, pisahkan dengan koma" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/></>}
        <textarea name="notes" placeholder="Catatan" className="w-full rounded-xl border border-blue-100 p-3 dark:bg-slate-950"/>
        <div className="grid grid-cols-2 gap-3"><button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-blue-100 py-3">Batal</button><button disabled={busy} className="rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50">Simpan</button></div>
      </form></div>}
    </main>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800"><p className="text-sm text-slate-500">{title}</p><p className="mt-2 text-2xl font-black text-blue-700">{value}</p></div>;
}
