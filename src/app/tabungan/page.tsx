"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, PiggyBank, ArrowDownToLine, ArrowUpFromLine, History } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatAppDate, getAppDateKey, getCalendarDayDifference } from "@/lib/datetime";

type Goal = {
  id: string; name: string; category: string; targetAmount: number; currentAmount: number; targetDate: string; priority: string;
  autoAllocateEnabled: boolean; autoAllocateDay: number | null; autoAllocateAmount: number;
  logs: { id: string; type: "DEPOSIT" | "WITHDRAW"; amount: number; createdAt: string; notes?: string | null }[];
};
type SavingsResponse = { today: string; walletBalance: number; goals: Goal[] };
const categories = ["Liburan", "Pendidikan", "Rumah", "Kendaraan", "Elektronik", "Dana Darurat", "Hobi", "Lainnya"];

export default function TabunganPage() {
  const [data, setData] = useState<SavingsResponse>({ today: "", walletBalance: 0, goals: [] });
  const [createOpen, setCreateOpen] = useState(false);
  const [transfer, setTransfer] = useState<{ goal: Goal; type: "DEPOSIT" | "WITHDRAW" } | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalCategory, setGoalCategory] = useState("Dana Darurat");
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/savings");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tabungan belum bisa dimuat. Coba lagi.");
      setData(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Tabungan belum bisa dimuat. Coba lagi.");
    }
  }, []);
  // The promise updates state after the savings request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  const total = useMemo(() => data.goals.reduce((sum, goal) => sum + goal.currentAmount, 0), [data.goals]);
  const allLogs = data.goals.flatMap((goal) => goal.logs.map((log) => ({ ...log, goalName: goal.name }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function createGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name")),
          category: String(form.get("category")),
          targetAmount: Number(form.get("targetAmount")),
          targetDate: String(form.get("targetDate")),
          priority: String(form.get("priority")),
          autoAllocateEnabled: form.get("autoAllocateEnabled") === "on",
          autoAllocateDay: Number(form.get("autoAllocateDay")) || null,
          autoAllocateAmount: Number(form.get("autoAllocateAmount")) || 0,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Target tabungan belum dibuat. Coba lagi.");
      setCreateOpen(false);
      await load();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Target tabungan belum dibuat. Coba lagi.");
    } finally { setBusy(false); }
  }

  async function submitTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transfer) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/savings/${transfer.goal.id}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: transfer.type, amount: Number(amount), notes: "Dari aplikasi TaQue" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Dana belum berpindah. Coba lagi.");
      setTransfer(null); setAmount("");
      await load();
    } catch (transferError) {
      setError(transferError instanceof Error ? transferError.message : "Dana belum berpindah. Coba lagi.");
    } finally { setBusy(false); }
  }

  function openTransfer(goal: Goal, type: "DEPOSIT" | "WITHDRAW") {
    setError("");
    setAmount("");
    setTransfer({ goal, type });
  }

  const recommendedPerDay = (goal: Goal) => {
    const days = Math.max(1, getCalendarDayDifference(data.today, goal.targetDate));
    return Math.max(0, Math.ceil((goal.targetAmount - goal.currentAmount) / days));
  };

  return <main className="mx-auto min-h-screen max-w-5xl px-4 py-5 pb-24 sm:px-7 md:px-10 md:pb-10">
    <header className="mb-5 flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-500">Rencana masa depan</p><h1 className="text-2xl font-black sm:text-3xl">Tabungan</h1></div><button onClick={() => setCreateOpen(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20" aria-label="Tambah target"><Plus/></button></header>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="rounded-[2rem] border border-blue-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
      <div className="flex flex-col items-center py-4 text-center">
        <div className="grid h-44 w-44 place-items-center rounded-full p-3 sm:h-56 sm:w-56" style={{ background: `conic-gradient(#522779 ${data.goals.length ? Math.min(100, total / data.goals.reduce((sum, goal) => sum + goal.targetAmount, 0) * 100) : 0}%, #e8e4ed 0)` }}>
          <div className="grid h-full w-full place-items-center rounded-full bg-white dark:bg-slate-900"><div><p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">Total tabungan</p><p className="mt-1 text-3xl font-black text-blue-600">{formatRupiah(total)}</p><p className="mt-1 text-xs font-bold text-blue-400">{data.goals.length} target aktif</p></div></div>
        </div>
        <div className="mt-5 grid w-full grid-cols-2 gap-3 sm:max-w-md"><div className="glass-panel glass-tint-violet rounded-2xl bg-blue-50 p-3 text-left dark:bg-blue-950"><p className="text-xs font-bold uppercase text-blue-600">Saldo dompet</p><p className="mt-1 font-black">{formatRupiah(data.walletBalance)}</p></div><div className="glass-panel glass-tint-teal rounded-2xl bg-sky-50 p-3 text-left dark:bg-sky-950"><p className="text-xs font-bold uppercase text-sky-700">Disimpan</p><p className="mt-1 font-black">{formatRupiah(total)}</p></div></div>
      </div>
    </section>
    <div className="mt-5 flex items-center justify-between gap-2"><div className="flex gap-2"><button disabled={!data.goals.length} onClick={() => data.goals[0] && openTransfer(data.goals[0], "DEPOSIT")} className="flex items-center gap-2 rounded-full bg-blue-600 px-4 py-3 text-sm font-black text-white disabled:opacity-40"><ArrowUpFromLine size={17}/>Tabung</button><button disabled={!data.goals.length} onClick={() => data.goals[0] && openTransfer(data.goals[0], "WITHDRAW")} className="flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-3 text-sm font-black text-blue-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"><ArrowDownToLine size={17}/>Tarik</button></div><button type="button" aria-label={showLogs ? "Tampilkan target tabungan" : "Tampilkan riwayat mutasi"} onClick={() => setShowLogs((value) => !value)} className="flex items-center gap-2 rounded-xl border border-blue-100 bg-white p-3 text-blue-700 dark:border-slate-700 dark:bg-slate-900"><History size={19}/><span className="hidden text-sm font-bold sm:inline">{showLogs ? "Target" : "Mutasi"}</span></button></div>
    <section className="mt-6">
      <div className="mb-3 flex items-end justify-between"><div><h2 className="text-xl font-black">{showLogs ? "Riwayat Mutasi" : "Target Saya"}</h2><p className="text-sm text-slate-500">{showLogs ? "Semua setoran dan penarikan." : "Sisihkan bertahap untuk hal yang penting."}</p></div>{!showLogs&&<button onClick={() => setCreateOpen(true)} className="text-sm font-extrabold text-blue-600">+ Target baru</button>}</div>
      {showLogs ? <div className="overflow-hidden rounded-2xl border border-blue-50 bg-white dark:border-slate-800 dark:bg-slate-900">{allLogs.length ? allLogs.map((log) => <div key={log.id} className="flex items-center gap-3 border-b p-4 last:border-0 dark:border-slate-800"><span className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950">{log.type === "DEPOSIT" ? <ArrowUpFromLine size={18}/> : <ArrowDownToLine size={18}/>}</span><span className="flex-1"><b className="block">{log.type === "DEPOSIT" ? "Setor" : "Tarik"} · {log.goalName}</b><small className="text-slate-400">{formatAppDate(log.createdAt, { dateStyle: "medium", timeStyle: "short" })}</small></span><b className="text-blue-700">{formatRupiah(log.amount)}</b></div>) : <p className="p-8 text-center text-slate-500">Belum ada mutasi tabungan.</p>}</div> :
      data.goals.length ? <div className="grid gap-3 md:grid-cols-2">{data.goals.map((goal) => {const percent=Math.min(100,goal.currentAmount/goal.targetAmount*100);return <article key={goal.id} className="rounded-3xl border border-blue-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-start justify-between gap-2"><div><span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-blue-700 dark:bg-blue-950 dark:text-blue-200">{goal.category}</span><h3 className="mt-2 text-lg font-black">{goal.name}</h3><p className="flex items-center gap-1 text-xs text-slate-400"><CalendarDays size={13}/>Target {formatAppDate(goal.targetDate, { dateStyle: "medium" })}</p></div><span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-black text-blue-700 dark:bg-blue-950 dark:text-blue-200">{Math.round(percent)}%</span></div><div className="mt-4 h-2.5 rounded-full bg-blue-50 dark:bg-slate-800"><div className="h-full rounded-full bg-blue-600" style={{width:`${percent}%`}}/></div><div className="mt-2 flex justify-between text-xs font-bold text-slate-500"><span>{formatRupiah(goal.currentAmount)}</span><span>{formatRupiah(goal.targetAmount)}</span></div><p className="mt-3 text-xs text-slate-500">Rekomendasi menabung: <b className="text-blue-700">{formatRupiah(recommendedPerDay(goal))}/hari</b>{goal.autoAllocateEnabled&&<span className="ml-2 text-blue-500">· Sisihkan {formatRupiah(goal.autoAllocateAmount)} tiap pemasukan</span>}</p><div className="mt-4 flex gap-2"><button onClick={()=>openTransfer(goal,"DEPOSIT")} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-extrabold text-white">Setor</button><button onClick={()=>openTransfer(goal,"WITHDRAW")} className="flex-1 rounded-xl bg-blue-50 py-2.5 text-sm font-extrabold text-blue-700 dark:bg-slate-800 dark:text-blue-200">Tarik</button></div></article>})}</div> :
      <div className="rounded-3xl border border-dashed border-blue-200 bg-white px-5 py-14 text-center dark:bg-slate-900"><PiggyBank className="mx-auto text-blue-500" size={40}/><h3 className="mt-3 text-lg font-black">Belum punya target tabungan</h3><p className="mt-1 text-sm text-slate-500">Mulai dari satu tujuan, lalu sisihkan sedikit demi sedikit.</p><button onClick={()=>setCreateOpen(true)} className="mt-4 rounded-full bg-blue-600 px-5 py-3 font-bold text-white">Buat target tabungan</button></div>}
    </section>
    {createOpen && <div className="fixed inset-0 z-50 grid items-end bg-slate-950/50 p-0 sm:place-items-center sm:p-4"><form onSubmit={createGoal} className="max-h-[92dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-t-[2rem] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:bg-slate-900 sm:rounded-[2rem] sm:p-5"><div className="flex items-center justify-between"><div><h2 className="text-xl font-black">Buat Target Tabungan</h2><p className="text-sm text-slate-500">Pilih template atau mulai dari tujuan sendiri.</p></div><button type="button" onClick={()=>setCreateOpen(false)} aria-label="Tutup">×</button></div><div className="flex flex-wrap gap-2" role="group" aria-label="Template target tabungan">{[["Dana Darurat","Dana Darurat"],["Liburan","Liburan"],["Gadget","Elektronik"]].map(([name,category])=><button key={name} type="button" onClick={()=>{setGoalName(name);setGoalCategory(category);}} className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-200">{name}</button>)}</div><label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400">Nama target<input name="name" required maxLength={70} value={goalName} onChange={(event)=>setGoalName(event.target.value)} placeholder="Contoh: Liburan Bali, laptop baru..." className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-sm normal-case dark:border-slate-700 dark:bg-slate-950"/></label><label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400">Target dana (Rp)<input name="targetAmount" type="number" min="1" required placeholder="0" className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-sm normal-case dark:border-slate-700 dark:bg-slate-950"/></label><label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400">Kategori<select name="category" value={goalCategory} onChange={(event)=>setGoalCategory(event.target.value)} className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-sm normal-case dark:border-slate-700 dark:bg-slate-950">{categories.map((category)=> <option key={category}>{category}</option>)}</select></label><label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400">Target tanggal<input name="targetDate" type="date" required min={getAppDateKey(new Date(data.today))} className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-sm normal-case dark:border-slate-700 dark:bg-slate-950"/></label><label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400">Prioritas<select name="priority" className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-sm normal-case dark:border-slate-700 dark:bg-slate-950"><option value="MEDIUM">Sedang</option><option value="HIGH">Prioritas utama</option><option value="LOW">Rendah</option></select></label><label className="flex items-center justify-between rounded-xl bg-blue-50 p-3 text-sm font-bold dark:bg-slate-800"><span>Sisihkan otomatis tiap ada pemasukan</span><input name="autoAllocateEnabled" type="checkbox" className="h-5 w-5 accent-blue-600"/></label><label className="block text-xs font-bold text-slate-500">Nominal per pemasukan (Rp)<input name="autoAllocateAmount" type="number" min="0" placeholder="0" className="mt-1 w-full rounded-xl border p-3 dark:bg-slate-950"/></label><p className="text-xs leading-5 text-slate-500">Alokasi dibatasi oleh nominal pemasukan dan sisa target, lalu dicatat sebagai pengeluaran tabungan agar saldo dompet tetap akurat.</p><div className="grid grid-cols-2 gap-3 pt-2"><button type="button" onClick={()=>setCreateOpen(false)} className="rounded-xl bg-slate-100 py-3 font-bold dark:bg-slate-800">Batal</button><button disabled={busy} className="rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50">{busy?"Menyimpan…":"Mulai Menabung"}</button></div></form></div>}
    {transfer && <div className="fixed inset-0 z-50 grid items-end bg-slate-950/50 p-0 sm:place-items-center sm:p-4"><form onSubmit={submitTransfer} className="w-full max-w-md space-y-4 rounded-t-[2rem] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] dark:bg-slate-900 sm:rounded-[2rem]"><div className="flex items-start justify-between"><div><h2 className="text-xl font-black">{transfer.type==="DEPOSIT"?"Setor Tabungan":"Tarik Tabungan"}</h2><p className="text-sm text-slate-500">{transfer.goal.name}</p></div><button type="button" onClick={()=>setTransfer(null)} aria-label="Tutup">×</button></div><label className="block text-sm font-bold">Nominal<input autoFocus type="number" min="1" max={transfer.type==="DEPOSIT"?data.walletBalance:transfer.goal.currentAmount} required value={amount} onChange={(event)=>setAmount(event.target.value)} className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-lg font-bold dark:border-slate-700 dark:bg-slate-950"/></label><div className="flex items-center justify-between text-xs text-slate-500"><span>{transfer.type==="DEPOSIT"?"Saldo dompet":"Isi celengan"} maksimum</span><button type="button" onClick={()=>setAmount(String(transfer.type==="DEPOSIT"?data.walletBalance:transfer.goal.currentAmount))} className="rounded-full bg-blue-100 px-3 py-1.5 font-black text-blue-700 dark:bg-blue-950 dark:text-blue-200">MAX</button></div><p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">{transfer.type==="DEPOSIT"?`Saldo dompet tersedia ${formatRupiah(data.walletBalance)}.`:`Saldo tabungan tersedia ${formatRupiah(transfer.goal.currentAmount)}.`}</p><div className="grid grid-cols-2 gap-3"><button type="button" onClick={()=>setTransfer(null)} className="rounded-xl bg-slate-100 py-3 font-bold dark:bg-slate-800">Batal</button><button disabled={busy||Number(amount)<=0} className="rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50">{busy?"Memproses…":"Konfirmasi"}</button></div></form></div>}
  </main>;
}
