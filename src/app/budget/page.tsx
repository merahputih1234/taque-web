"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleDollarSign, PiggyBank, Save, Wallet } from "lucide-react";
import { formatRupiah } from "@/lib/format";

type CategoryBudget = { id: string; category: string; monthlyLimit: number; spent: number; remaining: number };
type BudgetData = { dailyLimit: number; dailySpent: number; categories: CategoryBudget[] };
const initialCategories = ["Makanan", "Transportasi", "Belanja", "Tagihan", "Hiburan", "Kesehatan", "Pendidikan", "Lainnya"];

export default function BudgetPage() {
  const [data, setData] = useState<BudgetData>({ dailyLimit: 0, dailySpent: 0, categories: [] });
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [daily, setDaily] = useState("0");
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/budget");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Anggaran belum bisa dimuat. Coba lagi sebentar.");
      setData(result);
      setDaily(String(result.dailyLimit));
      setLimits(Object.fromEntries(result.categories.map((item: CategoryBudget) => [item.category, String(item.monthlyLimit)])));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Anggaran belum bisa dimuat. Coba lagi sebentar.");
    }
  }, []);
  // The promise updates state after the budget request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  const categories = useMemo(() => [...new Set([...initialCategories, ...data.categories.map((item) => item.category)])], [data.categories]);
  const cap = Number(daily) || 0;
  const ratio = cap > 0 ? Math.min(100, data.dailySpent / cap * 100) : 0;
  const categoryUsage = data.categories.length
    ? Math.round(data.categories.reduce((total, item) => (
      total + (item.monthlyLimit > 0 ? Math.min(100, item.spent / item.monthlyLimit * 100) : 0)
    ), 0) / data.categories.length)
    : 0;

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/budget", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dailyLimit: Number(daily) || 0,
          categories: Object.entries(limits).filter(([, value]) => Number(value) > 0).map(([category, value]) => ({ category, monthlyLimit: Number(value) })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perubahan anggaran belum tersimpan. Coba lagi.");
      setEditing(false);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Perubahan anggaran belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto min-h-screen max-w-5xl px-4 py-5 pb-24 sm:px-7 md:px-10 md:pb-10">
    <header className="mb-5 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-500">Kontrol pengeluaran</p><h1 className="text-2xl font-black sm:text-3xl">Anggaran</h1></div><button onClick={() => setEditing(true)} className="flex shrink-0 items-center gap-2 rounded-full bg-blue-600 px-3.5 py-2.5 text-sm font-bold text-white"><Save size={16}/><span className="hidden xs:inline sm:inline">Atur batas</span></button></header>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="glass-panel glass-tint-brand rounded-[2rem] bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-lg shadow-blue-600/15 sm:p-7">
      <div className="flex items-start gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><Wallet/></span><div className="flex-1"><p className="text-xs font-bold uppercase tracking-widest text-blue-100">Batas budget harian</p><p className="mt-1 text-3xl font-black">{formatRupiah(data.dailyLimit)}</p></div></div>
      <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/20"><div className={`h-full rounded-full ${ratio >= 100 ? "bg-amber-300" : "bg-white"}`} style={{ width: `${ratio}%` }}/></div>
      <div className="mt-2 flex justify-between text-xs font-bold text-blue-100"><span>Terpakai hari ini · {formatRupiah(data.dailySpent)} ({Math.round(ratio)}%)</span><span>Sisa {formatRupiah(Math.max(0, data.dailyLimit - data.dailySpent))}</span></div>
    </section>
    <div className="mt-6 flex items-end justify-between"><div><h2 className="text-xl font-black">Batas per kategori</h2><p className="text-sm text-slate-500">Lihat pengeluaranmu dibanding batas tiap kategori.</p></div><span className="text-xs font-bold text-blue-600">{data.categories.length} aktif</span></div>
    {!data.categories.length ? <section className="mt-4 rounded-3xl border border-dashed border-blue-200 bg-white px-5 py-10 text-center dark:bg-slate-900"><CircleDollarSign className="mx-auto text-blue-500"/><h3 className="mt-3 font-bold">Belum ada limit kategori</h3><p className="mt-1 text-sm text-slate-500">Pasang batas belanja agar pengeluaran lebih terkontrol.</p><button onClick={() => setEditing(true)} className="mt-4 rounded-full bg-blue-600 px-5 py-2.5 font-bold text-white">Atur limit sekarang</button></section> :
      <section className="mt-4 grid gap-3 sm:grid-cols-2">{data.categories.map((item) => {const used=Math.min(100,item.spent/item.monthlyLimit*100);return <article key={item.id} className="rounded-2xl border border-blue-50 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950"><CircleDollarSign size={19}/></span><b>{item.category}</b></div><b className="text-sm text-blue-700 dark:text-blue-300">{formatRupiah(item.monthlyLimit)}</b></div><div className="mt-3 h-2 rounded-full bg-blue-50 dark:bg-slate-800"><div className={`h-2 rounded-full ${used>=100?"bg-amber-500":"bg-blue-500"}`} style={{width:`${used}%`}}/></div><div className="mt-2 flex justify-between text-xs text-slate-400"><span>Terpakai {formatRupiah(item.spent)}</span><span>{Math.round(used)}%</span></div></article>})}</section>}
    <aside className="mt-6 rounded-3xl border border-blue-100 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/40"><h3 className="flex items-center gap-2 font-extrabold text-blue-900 dark:text-blue-100"><SparklesIcon/> Coba aturan 50/30/20</h3><p className="mt-2 text-sm leading-6 text-blue-800 dark:text-blue-200">Sebagai titik awal, kamu bisa membagi penghasilan: 50% untuk kebutuhan, 30% untuk keinginan, dan 20% untuk tabungan serta dana darurat. Sesuaikan dengan keadaanmu, ya.</p></aside>
    <section className="glass-panel mt-7 rounded-3xl border border-blue-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-black">Pemakaian anggaran</h2>
      <p className="text-sm text-slate-500">Lihat berapa banyak batas harian dan kategori yang sudah terpakai.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <BudgetUsage label="Batas harian" percent={Math.round(ratio)} />
        {data.categories.length
          ? <BudgetUsage label="Rata-rata batas kategori" percent={categoryUsage} />
          : <p className="rounded-xl bg-blue-50 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">Atur batas kategori untuk melihat pemakaiannya di sini.</p>}
      </div>
    </section>
    {editing && <div className="fixed inset-0 z-50 grid items-end bg-slate-950/50 p-0 sm:place-items-center sm:p-4"><section className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-slate-900 sm:rounded-[2rem] sm:p-5"><div className="flex items-start justify-between"><div><h2 className="text-xl font-black">Atur batas anggaran</h2><p className="mt-1 text-sm text-slate-500">Tentukan batas harian dan batas bulanan tiap kategori.</p></div><button onClick={() => setEditing(false)} aria-label="Tutup">×</button></div><label className="mt-5 block text-sm font-bold">Batas harian<input type="number" min="0" value={daily} onChange={(event) => setDaily(event.target.value)} className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"/></label><h3 className="mb-2 mt-5 font-extrabold">Batas bulanan per kategori</h3><div className="space-y-2">{(expanded ? categories : categories.slice(0, 4)).map((category) => <label key={category} className="grid gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-[1fr_12rem] sm:items-center"><span className="font-bold">{category}</span><input aria-label={`Batas ${category}`} type="number" min="0" placeholder="Tanpa batas" value={limits[category] ?? ""} onChange={(event) => setLimits({ ...limits, [category]: event.target.value })} className="w-full rounded-full border border-blue-100 bg-white px-3 py-2 text-right text-sm dark:border-slate-700 dark:bg-slate-950"/></label>)}</div>{categories.length>4&&<button onClick={()=>setExpanded((value)=>!value)} className="mt-3 text-sm font-bold text-blue-600">{expanded?"Sembunyikan kategori":"Lihat kategori lainnya"}</button>}<div className="mt-5 grid grid-cols-2 gap-3"><button onClick={()=>setEditing(false)} className="rounded-xl bg-slate-100 py-3 font-bold dark:bg-slate-800">Batal</button><button disabled={busy} onClick={()=>void save()} className="rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50">{busy?"Menyimpan…":"Simpan batas"}</button></div></section></div>}
  </main>;
}

function SparklesIcon(){return <PiggyBank size={19}/>}

function BudgetUsage({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="glass-panel glass-tint-violet rounded-xl bg-blue-50 p-4 dark:bg-slate-800">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-bold">{label}</span>
        <span className="font-extrabold text-blue-700 dark:text-blue-300">{percent}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white dark:bg-slate-950">
        <div className="h-full rounded-full bg-blue-600" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
