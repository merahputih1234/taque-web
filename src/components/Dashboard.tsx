"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Bot, Camera, ChevronRight,
  Eye, EyeOff, FileDown, Landmark, Plus, Search, Sparkles, Wallet, X,
  Pencil, Save,
} from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatAppDate, getAppDateKey } from "@/lib/datetime";
import { getDashboardInsight } from "@/lib/finance-insights";
import {
  getFinancialProvider,
  getFinancialProviders,
  type FinancialProviderCode,
  type FinancialProviderKind,
} from "@/lib/financial-providers";
import RecordingModal from "@/components/RecordingModal";
import DynaRobot3D from "@/components/DynaRobot3D";

type Transaction = {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  date: string;
  description: string;
  source: string;
  isRead: boolean;
};
type AssetTransfer = {
  id: string;
  type: "DEPOSIT" | "WITHDRAW";
  amount: number;
  notes: string | null;
  createdAt: string;
};
type Asset = {
  id: string;
  name: string;
  category: "BANK_ACCOUNT" | "EWALLET" | "DEPOSIT" | "INVESTMENT" | "GOLD" | "OTHER";
  providerCode: string | null;
  balance: number;
  transfers: AssetTransfer[];
};
type DashboardData = {
  totalIncome: number;
  totalExpense: number;
  walletBalance: number;
  totalSavings: number;
  totalAssets: number;
  totalWealth: number;
  assets: Asset[];
  today: string;
  nearestCredit: null | { title: string; personName: string; totalAmount: number; paidAmount: number; dueDate: string };
  prioritySaving: null | { name: string; targetAmount: number; currentAmount: number; targetDate: string };
  transactions: Transaction[];
};
const periods = [
  ["today", "Hari Ini"], ["week", "Minggu Ini"], ["month", "Bulan Ini"], ["all", "Semua"],
] as const;

export default function Dashboard({ dashboardTitle, dashboardSubtitle }: { dashboardTitle: string; dashboardSubtitle: string }) {
  const [period, setPeriod] = useState<(typeof periods)[number][0]>("month");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [mode, setMode] = useState<"manual" | "dyna" | "ocr" | null>(null);
  const [activeDetail, setActiveDetail] = useState<"INCOME" | "EXPENSE" | null>(null);
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [showBalance, setShowBalance] = useState(true);
  const [assetCreateOpen, setAssetCreateOpen] = useState(false);
  const [assetTransfer, setAssetTransfer] = useState<{ asset: Asset; type: AssetTransfer["type"] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/dashboard?period=${period}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Dashboard belum bisa dibuka. Coba lagi sebentar.");
      setData(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Data belum bisa dimuat. Coba lagi sebentar.");
    } finally {
      setLoading(false);
    }
  }, [period]);
  // The promise updates state after the dashboard request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const visibleTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    if (!query) return data?.transactions ?? [];
    return (data?.transactions ?? []).filter((item) =>
      `${item.category} ${item.description} ${item.amount}`.toLocaleLowerCase("id-ID").includes(query),
    );
  }, [data, search]);
  const groupedTransactions = useMemo(() => {
    const groups = new Map<string, Transaction[]>();
    for (const item of visibleTransactions) {
      const key = getAppDateKey(new Date(item.date));
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.entries()];
  }, [visibleTransactions]);
  const dashboardInsight = !loading && data
    ? getDashboardInsight(data.totalIncome, data.totalExpense, period)
    : { title: dashboardTitle, subtitle: dashboardSubtitle };
  const dynaTip = !data || loading
    ? "Aku sedang menyiapkan ringkasan keuanganmu."
    : data.totalIncome === 0 && data.totalExpense === 0
      ? "Mulai catat satu transaksi dulu, nanti aku bantu lihat pola uangmu."
      : data.totalExpense > data.totalIncome
        ? "Pengeluaranmu lebih besar dari pemasukan pada periode ini. Coba cek kategori yang paling banyak terpakai."
        : data.prioritySaving
          ? `Target “${data.prioritySaving.name}” sudah menunggu. Sedikit demi sedikit, progresnya tetap jalan.`
          : "Ringkasanmu sudah siap. Pertahankan kebiasaan mencatat agar arah keuanganmu makin kelihatan.";

  async function openTransaction(item: Transaction) {
    setTransaction(item);
    if (!item.isRead) {
      try {
        await fetch(`/api/transactions/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: true }),
        });
        await load();
      } catch {
        setError("Transaksi sudah terbuka, tapi status dibacanya belum sempat diperbarui.");
      }
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 pb-24 pt-5 sm:px-7 md:px-10 md:pb-10">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 md:hidden">
          <div className="glass-panel glass-tint-violet grid size-[68px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
            <Image src="/taque-logo.png" alt="TaQue — Tabungan Que" width={768} height={768} className="size-[66px] object-contain" />
          </div>
          <div><p className="font-extrabold leading-5">TaQue</p><p className="text-[11px] font-semibold text-slate-500">Catat uangmu dengan rapi.</p></div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setSearchOpen((value) => !value)} aria-label="Cari transaksi" className="grid h-11 w-11 place-items-center rounded-full border border-blue-100 bg-white text-blue-600 dark:border-slate-700 dark:bg-slate-900"><Search size={19}/></button>
          <a href={`/api/reports/pdf?period=${period}`} className="grid h-11 w-11 place-items-center rounded-full border border-blue-100 bg-white text-blue-600 dark:border-slate-700 dark:bg-slate-900" aria-label="Unduh laporan PDF"><FileDown size={19}/></a>
          <button onClick={() => setQuickOpen(true)} aria-label="Tambah transaksi" className="grid h-11 w-11 place-items-center rounded-full bg-blue-700 text-white shadow-sm shadow-blue-900/20 md:hidden"><Plus size={20}/></button>
        </div>
      </header>

      {searchOpen && <div className="glass-panel mb-5 flex items-center gap-2 rounded-2xl border border-blue-200 bg-white px-4 py-2 shadow-sm dark:bg-slate-900"><Search size={18} className="text-blue-500"/><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari transaksi atau nominal..." className="min-w-0 flex-1 bg-transparent py-2 outline-none"/><button onClick={() => { setSearch(""); setSearchOpen(false); }} aria-label="Tutup pencarian"><X size={18}/></button></div>}

      {data?.today && <div className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-slate-400">{formatAppDate(data.today, { weekday: "long", day: "numeric", month: "long" })}</div>}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-black tracking-tight sm:text-4xl">{dashboardInsight.title}</h1><p className="mt-1 text-slate-500">{dashboardInsight.subtitle}</p></div>
        <Link href="/chat" className="hidden items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-200 sm:flex"><Sparkles size={17}/> Catat via Chat</Link>
      </div>

      <section className="dyna-dashboard-card glass-panel glass-tint-violet mb-5 flex items-center justify-between gap-2 overflow-hidden rounded-3xl border border-violet-100 p-4 sm:px-6">
        <div className="min-w-0 py-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-violet-800 dark:bg-slate-900/60 dark:text-violet-200"><Sparkles size={13}/> Catatan dari Dyna</span>
          <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-slate-700 dark:text-slate-200">{dynaTip}</p>
          <Link href="/chat" className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-blue-700 hover:underline dark:text-blue-300">Ngobrol dengan Dyna <ChevronRight size={14}/></Link>
        </div>
        <DynaRobot3D className="h-36 w-28 shrink-0 sm:h-52 sm:w-44" variant="compact" />
      </section>

      {error && <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {loading || !data ? <div className="mb-5 h-72 animate-pulse rounded-[2rem] bg-blue-100 dark:bg-slate-800"/> : (
        <>
          <section className="overflow-hidden rounded-[2rem] border border-blue-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="glass-panel glass-tint-brand relative m-2 rounded-[1.7rem] bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-600 px-6 py-7 text-center text-white shadow-lg shadow-blue-900/15 sm:px-10 sm:py-9">
              <span className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold"><ArrowUpRight size={15}/> IDR</span>
              <button onClick={() => setShowBalance((value) => !value)} aria-label="Tampilkan atau sembunyikan saldo" className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-white/15">{showBalance ? <Eye size={18}/> : <EyeOff size={18}/>}</button>
              <p className="mt-9 text-xs font-extrabold uppercase tracking-[.2em] text-blue-100">Total Kekayaan</p>
              <p className="mt-2 text-4xl font-black sm:text-5xl">{showBalance ? formatRupiah(data.totalWealth) : "••••••••"}</p>
            </div>
            <div className="grid grid-cols-3 divide-x divide-blue-100 px-2 py-5 dark:divide-slate-700 sm:px-5">
              <div className="min-w-0 px-1 text-center"><p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:gap-2 sm:text-xs sm:tracking-widest"><Wallet size={14} className="shrink-0 text-blue-500"/> Dompet</p><p className="mt-1 truncate text-sm font-extrabold sm:text-lg">{showBalance ? formatRupiah(data.walletBalance) : "••••"}</p></div>
              <div className="min-w-0 px-1 text-center"><p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:gap-2 sm:text-xs sm:tracking-widest"><span className="text-blue-500">◈</span> Tabungan</p><p className="mt-1 truncate text-sm font-extrabold sm:text-lg">{showBalance ? formatRupiah(data.totalSavings) : "••••"}</p></div>
              <div className="min-w-0 px-1 text-center"><p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:gap-2 sm:text-xs sm:tracking-widest"><Landmark size={14} className="shrink-0 text-blue-500"/> Aset</p><p className="mt-1 truncate text-sm font-extrabold sm:text-lg">{showBalance ? formatRupiah(data.totalAssets) : "••••"}</p></div>
            </div>
          </section>

          <section className="mt-5 rounded-3xl border border-blue-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-black"><Landmark size={19} className="text-blue-600"/> Aset</h2>
                <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">Pindahkan dana dari dompet ke aset. Ini mengubah pembagian harta, bukan menambah pemasukan atau pengeluaran.</p>
              </div>
              <button onClick={() => setAssetCreateOpen(true)} className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"><Plus size={16}/> Tambah aset</button>
            </div>
            {data.assets.length ? <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {data.assets.map((asset) => <article key={asset.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {(asset.category === "BANK_ACCOUNT" || asset.category === "EWALLET") && <ProviderMark providerCode={asset.providerCode} name={asset.name}/>}
                    <div className="min-w-0">
                      <p className="truncate font-bold">{asset.name}</p>
                      <p className="text-xs text-slate-500">{assetCategoryDescription(asset)}</p>
                    </div>
                  </div>
                  <p className="text-base font-black">{showBalance ? formatRupiah(asset.balance) : "••••"}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button disabled={data.walletBalance <= 0} onClick={() => setAssetTransfer({ asset, type: "DEPOSIT" })} className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-950 dark:text-blue-200"><ArrowRightLeft size={14}/> Pindah dari dompet</button>
                  <button disabled={asset.balance <= 0} onClick={() => setAssetTransfer({ asset, type: "WITHDRAW" })} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200"><ArrowDownLeft size={14}/> Tarik ke dompet</button>
                </div>
                {asset.transfers.length > 0 && <ul className="mt-3 space-y-1.5 text-xs text-slate-500">
                  {asset.transfers.slice(0, 3).map((transfer) => <li key={transfer.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                    <span>{transfer.type === "DEPOSIT" ? "Dari dompet" : "Ke dompet"} · {formatAppDate(transfer.createdAt, { dateStyle: "medium" })}{transfer.notes ? ` · ${transfer.notes}` : ""}</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">{showBalance ? formatRupiah(transfer.amount) : "••••"}</span>
                  </li>)}
                </ul>}
              </article>)}
            </div> : <div className="mt-4 rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 px-4 py-6 text-center dark:border-slate-700 dark:bg-slate-800/50">
              <p className="text-sm font-bold">Belum ada aset</p>
              <p className="mt-1 text-xs text-slate-500">Tambahkan aset, lalu pindahkan dana dari dompet untuk mulai mencatat nilainya.</p>
            </div>}
          </section>

          <section className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link href="/kredit" className="group flex items-center justify-between overflow-hidden rounded-2xl border border-blue-100 bg-white p-4 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950"><ArrowDownLeft size={18}/></span><span><b className="block">Utang & Piutang</b><small className="text-slate-400">Kelola tagihan</small></span></span><ChevronRight className="text-blue-400"/>
            </Link>
            <Link href="/tabungan" className="group flex items-center justify-between overflow-hidden rounded-2xl border border-blue-100 bg-white p-4 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-sky-50 text-sky-600 dark:bg-sky-950"><span className="text-lg">◈</span></span><span><b className="block">Target Tabungan</b><small className="text-slate-400">{data.prioritySaving?.name ?? "Mulai menabung"}</small></span></span><ChevronRight className="text-blue-400"/>
            </Link>
          </section>

          <section className="mt-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex flex-1 gap-1 rounded-full border border-blue-100 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
                {periods.map(([value, label]) => <button key={value} onClick={() => setPeriod(value)} className={`flex-1 rounded-full px-2 py-2 text-xs font-extrabold transition sm:text-sm ${period === value ? "bg-blue-600 text-white shadow" : "text-slate-500 hover:bg-blue-50 dark:hover:bg-slate-800"}`}>{label}</button>)}
              </div>
              <span className="hidden rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600 sm:inline">Ringkasan</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setActiveDetail("INCOME")} className="glass-color-card glass-tint-violet rounded-3xl bg-blue-600 p-4 text-left text-white shadow-md shadow-blue-600/15 transition hover:-translate-y-0.5 sm:p-5">
                <span className="flex items-center justify-between"><span className="text-xs font-black uppercase tracking-widest text-blue-100">Pemasukan</span><ArrowUpRight className="rounded-full bg-white/15 p-1" size={30}/></span>
                <span className="mt-6 block text-xl font-black sm:text-2xl">{formatRupiah(data.totalIncome)}</span><span className="mt-3 inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">Lihat detail <ChevronRight className="ml-1" size={14}/></span>
              </button>
              <button onClick={() => setActiveDetail("EXPENSE")} className="glass-color-card glass-tint-teal rounded-3xl bg-sky-100 p-4 text-left text-blue-900 shadow-sm transition hover:-translate-y-0.5 dark:bg-blue-950 dark:text-blue-100 sm:p-5">
                <span className="flex items-center justify-between"><span className="text-xs font-black uppercase tracking-widest text-blue-500">Pengeluaran</span><ArrowDownLeft className="rounded-full bg-blue-600 p-1 text-white" size={30}/></span>
                <span className="mt-6 block text-xl font-black sm:text-2xl">{formatRupiah(data.totalExpense)}</span><span className="mt-3 inline-flex rounded-full bg-blue-600/10 px-3 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-200">Lihat detail <ChevronRight className="ml-1" size={14}/></span>
              </button>
            </div>
          </section>

          {data.prioritySaving && <Link href="/tabungan" className="mt-5 block rounded-2xl border border-blue-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between"><span className="text-sm font-bold">Target utama · {data.prioritySaving.name}</span><span className="text-xs font-extrabold text-blue-600">{Math.round(data.prioritySaving.currentAmount / data.prioritySaving.targetAmount * 100)}%</span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-50 dark:bg-slate-800"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, data.prioritySaving.currentAmount / data.prioritySaving.targetAmount * 100)}%` }}/></div>
          </Link>}

          <section className="mt-7">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-black">Riwayat Transaksi</h2><button onClick={() => setQuickOpen(true)} className="hidden items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white sm:flex"><Plus size={17}/> Catat uang</button></div>
            {!visibleTransactions.length ? <div className="rounded-3xl border border-dashed border-blue-200 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-500 dark:bg-blue-950"><FileDown/></div><p className="mt-3 font-bold">Belum ada catatan transaksi</p><p className="mt-1 text-sm text-slate-400">Transaksi yang dicatat akan langsung muncul di sini.</p><button onClick={() => setQuickOpen(true)} className="mt-4 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">Catat transaksi</button></div> :
              groupedTransactions.map(([day, items]) => <div key={day} className="mb-4"><h3 className="mb-2 px-1 text-xs font-extrabold uppercase tracking-widest text-slate-400">{formatAppDate(day, { weekday: "long", day: "numeric", month: "long" })}</h3><div className="overflow-hidden rounded-2xl border border-blue-50 bg-white dark:border-slate-800 dark:bg-slate-900">
                {items.map((item) => <button key={item.id} onClick={() => void openTransaction(item)} className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 dark:border-slate-800">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${item.type === "INCOME" ? "bg-blue-50 text-blue-600 dark:bg-blue-950" : "bg-sky-50 text-sky-700 dark:bg-sky-950"}`}>{item.type === "INCOME" ? <ArrowDownLeft size={19}/> : <ArrowUpRight size={19}/>}</span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2 font-bold">{item.category}{!item.isRead && <span className="h-2 w-2 rounded-full bg-blue-500"/>}</span><span className="block truncate text-xs text-slate-400">{item.description || "Tanpa catatan"}</span></span>
                  <span className={`whitespace-nowrap text-sm font-extrabold ${item.type === "INCOME" ? "text-blue-600" : "text-slate-700 dark:text-slate-200"}`}>{item.type === "INCOME" ? "+" : "-"}{formatRupiah(item.amount)}</span>
                </button>)}
              </div></div>)}
          </section>
        </>
      )}
      {quickOpen && <QuickSheet onClose={() => setQuickOpen(false)} onSelect={(value) => { setQuickOpen(false); setMode(value); }}/>}
      {mode && <RecordingModal mode={mode} onClose={() => setMode(null)} onSaved={() => { setMode(null); void load(); }}/>}
      {activeDetail && <TransactionListModal type={activeDetail} transactions={data?.transactions ?? []} onClose={() => setActiveDetail(null)} onSelect={(item) => { setActiveDetail(null); void openTransaction(item); }}/>}
      {transaction && <TransactionModal item={transaction} onClose={() => setTransaction(null)} onChanged={() => { setTransaction(null); void load(); }}/>}
      {assetCreateOpen && <AssetCreateModal onClose={() => setAssetCreateOpen(false)} onSaved={() => { setAssetCreateOpen(false); void load(); }}/>}
      {assetTransfer && <AssetTransferModal asset={assetTransfer.asset} type={assetTransfer.type} walletBalance={data?.walletBalance ?? 0} onClose={() => setAssetTransfer(null)} onSaved={() => { setAssetTransfer(null); void load(); }}/>}
    </main>
  );
}

function assetCategoryLabel(category: Asset["category"]) {
  return {
    BANK_ACCOUNT: "Rekening bank",
    EWALLET: "E-wallet",
    DEPOSIT: "Deposito",
    INVESTMENT: "Investasi",
    GOLD: "Emas",
    OTHER: "Lainnya",
  }[category];
}

function assetCategoryDescription(asset: Asset) {
  if (asset.category !== "BANK_ACCOUNT" && asset.category !== "EWALLET") return assetCategoryLabel(asset.category);
  const provider = getFinancialProvider(asset.providerCode);
  const providerName = asset.providerCode === "BANK_OTHER" || asset.providerCode === "WALLET_OTHER"
    ? asset.name
    : provider?.name ?? "Penyedia";
  return `${assetCategoryLabel(asset.category)} · ${providerName}`;
}

function ProviderMark({ providerCode, name, large = false }: { providerCode: string | null; name: string; large?: boolean }) {
  const provider = getFinancialProvider(providerCode);
  const isOther = providerCode === "BANK_OTHER" || providerCode === "WALLET_OTHER";
  const initials = isOther && name !== "Bank lainnya" && name !== "E-wallet lainnya"
    ? name.trim().split(/\s+/).slice(0, 3).map((part) => part[0]).join("").toUpperCase()
    : provider?.initials ?? "BANK";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-xl font-black tracking-tight ${large ? "size-11 text-[10px]" : "size-10 text-[9px]"}`}
      style={{ backgroundColor: provider?.background ?? "#475569", color: provider?.color ?? "#FFFFFF" }}
    >
      {initials}
    </span>
  );
}

function AssetCreateModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Asset["category"]>("OTHER");
  const [providerCode, setProviderCode] = useState<FinancialProviderCode | null>(null);
  const [providerSearch, setProviderSearch] = useState("");
  const [initialBalance, setInitialBalance] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isAccountAsset = category === "BANK_ACCOUNT" || category === "EWALLET";
  const providerKind: FinancialProviderKind = category === "BANK_ACCOUNT" ? "BANK" : "EWALLET";
  const filteredProviders = useMemo(() => {
    const providers = getFinancialProviders(providerKind);
    const query = providerSearch.trim().toLocaleLowerCase("id-ID");
    return query ? providers.filter((provider) => provider.name.toLocaleLowerCase("id-ID").includes(query)) : providers;
  }, [providerKind, providerSearch]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isAccountAsset && (!providerCode || initialBalance.trim() === "")) {
      setError("Pilih penyedia dan masukkan saldo awal.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isAccountAsset
          ? { name, category, providerCode, initialBalance: Number(initialBalance) }
          : { name, category }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Aset belum bisa ditambahkan.");
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Aset belum bisa ditambahkan.");
    } finally {
      setBusy(false);
    }
  }

  return <Modal onClose={onClose}><form onSubmit={(event) => void save(event)} className="space-y-4 p-5">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-black">Tambah aset</h2><p className="mt-1 text-sm text-slate-500">Rekening bank dan e-wallet dicatat sebagai saldo kekayaan terpisah dari dompet.</p></div><button type="button" onClick={onClose} aria-label="Tutup"><X/></button></div>
    <label className="block text-sm font-bold">Jenis aset<select value={category} onChange={(event) => { const next = event.target.value as Asset["category"]; setCategory(next); setProviderCode(null); }} className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"><option value="BANK_ACCOUNT">Rekening bank</option><option value="EWALLET">E-wallet</option><option value="DEPOSIT">Deposito</option><option value="INVESTMENT">Investasi</option><option value="GOLD">Emas</option><option value="OTHER">Lainnya</option></select></label>
    {isAccountAsset && <div className="space-y-3">
      <div>
        <label className="block text-sm font-bold" htmlFor="asset-provider-search">Pilih {providerKind === "BANK" ? "bank" : "e-wallet"}</label>
        <input id="asset-provider-search" value={providerSearch} onChange={(event) => setProviderSearch(event.target.value)} placeholder={`Cari ${providerKind === "BANK" ? "bank" : "e-wallet"}...`} className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"/>
        <div role="group" aria-label={providerKind === "BANK" ? "Pilihan bank" : "Pilihan e-wallet"} className="mt-2 grid max-h-52 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
          {filteredProviders.map((provider) => <button key={provider.code} type="button" aria-label={`Pilih ${provider.name}`} aria-pressed={providerCode === provider.code} onPointerDown={() => setProviderCode(provider.code)} onClick={() => setProviderCode(provider.code)} className={`touch-manipulation flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${providerCode === provider.code ? "border-blue-600 bg-blue-50 dark:bg-blue-950" : "border-blue-100 bg-white hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"}`}>
            <ProviderMark providerCode={provider.code} name={provider.name} large/>
            <span className="truncate text-xs font-bold">{provider.name}</span>
          </button>)}
          {!filteredProviders.length && <p className="col-span-full py-3 text-center text-sm text-slate-500">Penyedia tidak ditemukan.</p>}
        </div>
      </div>
      <label className="block text-sm font-bold">{providerCode === "BANK_OTHER" || providerCode === "WALLET_OTHER" ? "Nama bank/e-wallet" : "Nama rekening/e-wallet"}<input autoFocus required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder={providerCode === "BANK_OTHER" || providerCode === "WALLET_OTHER" ? "Contoh: Penyedia lainnya" : "Contoh: Akun utama"} className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"/></label>
      <label className="block text-sm font-bold">Saldo saat ini<input required type="number" min="0" max="9999999999999.99" step="0.01" value={initialBalance} onChange={(event) => setInitialBalance(event.target.value)} placeholder="0" className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"/></label>
      <p className="text-xs leading-5 text-slate-500">Masukkan saldo yang belum tercatat di dompet. Saldo awal tidak membuat transaksi atau mengubah saldo dompet. Tanda inisial membantu membedakan bank dan e-wallet.</p>
    </div>}
    {!isAccountAsset && <label className="block text-sm font-bold">Nama aset<input autoFocus required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="Contoh: Emas atau deposito" className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"/></label>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="grid grid-cols-2 gap-3"><button type="button" onClick={onClose} className="rounded-xl bg-slate-100 py-3 font-bold dark:bg-slate-800">Batal</button><button disabled={busy || !name.trim() || (isAccountAsset && (!providerCode || initialBalance.trim() === ""))} className="rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50">{busy ? "Menyimpan…" : "Tambah aset"}</button></div>
  </form></Modal>;
}

function AssetTransferModal({ asset, type, walletBalance, onClose, onSaved }: { asset: Asset; type: AssetTransfer["type"]; walletBalance: number; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isDeposit = type === "DEPOSIT";
  const maxAmount = isDeposit ? walletBalance : asset.balance;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/assets/${asset.id}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, amount: Number(amount), notes }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Transfer belum berhasil.");
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Transfer belum berhasil.");
    } finally {
      setBusy(false);
    }
  }

  return <Modal onClose={onClose}><form onSubmit={(event) => void save(event)} className="space-y-4 p-5">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-black">{isDeposit ? "Pindah ke aset" : "Tarik ke dompet"}</h2><p className="mt-1 text-sm text-slate-500">{asset.name}</p></div><button type="button" onClick={onClose} aria-label="Tutup"><X/></button></div>
    <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">{isDeposit ? `Saldo dompet tersedia ${formatRupiah(walletBalance)}.` : `Saldo aset tersedia ${formatRupiah(asset.balance)}.`} Total kekayaan tetap sama.</p>
    <label className="block text-sm font-bold">Nominal<input autoFocus required type="number" min="0.01" max={maxAmount} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-2 w-full rounded-xl border border-blue-100 p-3 text-lg font-bold dark:border-slate-700 dark:bg-slate-950"/></label>
    <div className="-mt-2 flex justify-end"><button type="button" disabled={maxAmount <= 0} onClick={() => setAmount(String(maxAmount))} className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-black text-blue-700 disabled:opacity-50 dark:bg-blue-950 dark:text-blue-200">Gunakan semua</button></div>
    <label className="block text-sm font-bold">Catatan (opsional)<input maxLength={200} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Contoh: beli emas" className="mt-2 w-full rounded-xl border border-blue-100 p-3 dark:border-slate-700 dark:bg-slate-950"/></label>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="grid grid-cols-2 gap-3"><button type="button" onClick={onClose} className="rounded-xl bg-slate-100 py-3 font-bold dark:bg-slate-800">Batal</button><button disabled={busy || Number(amount) <= 0 || Number(amount) > maxAmount} className="rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50">{busy ? "Memproses…" : "Konfirmasi transfer"}</button></div>
  </form></Modal>;
}

function QuickSheet({ onClose, onSelect }: { onClose: () => void; onSelect: (value: "manual" | "dyna" | "ocr") => void }) {
  const options = [
    { value: "manual" as const, label: "Catat Manual", description: "Pemasukan atau pengeluaran", icon: Plus },
    { value: "dyna" as const, label: "Dyna AI", description: "Catat dengan bahasa natural", icon: Bot },
    { value: "ocr" as const, label: "Scan Struk", description: "Foto struk dan baca otomatis", icon: Camera },
  ];
  return <div className="fixed inset-0 z-50 bg-slate-950/40" onMouseDown={onClose}><section onMouseDown={(event) => event.stopPropagation()} className="absolute inset-x-0 bottom-0 rounded-t-[2rem] bg-white p-5 dark:bg-slate-900 sm:inset-x-auto sm:bottom-8 sm:left-1/2 sm:w-[min(100%-2rem,30rem)] sm:-translate-x-1/2 sm:rounded-[2rem]"><div className="mb-4 flex items-center justify-between"><h2 className="font-black">Pilih Menu Transaksi</h2><button onClick={onClose} aria-label="Tutup"><X/></button></div>{options.map(({ value, label, description, icon: Icon }) => <button key={value} onClick={() => onSelect(value)} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-blue-50 dark:hover:bg-slate-800"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><Icon/></span><span><b className="block">{label}</b><small className="text-slate-400">{description}</small></span><ChevronRight className="ml-auto text-blue-400"/></button>)}</section></div>;
}

function TransactionListModal({ type, transactions, onClose, onSelect }: { type: "INCOME" | "EXPENSE"; transactions: Transaction[]; onClose: () => void; onSelect: (item: Transaction) => void }) {
  const items = transactions.filter((item) => item.type === type);
  return <Modal onClose={onClose}><div className="border-b border-slate-100 p-5 dark:border-slate-800"><h2 className="text-xl font-black">{type === "INCOME" ? "Detail Pemasukan" : "Detail Pengeluaran"}</h2><p className="mt-1 text-sm text-slate-400">Periode terpilih</p></div>{items.length ? items.map((item) => <button key={item.id} onClick={() => onSelect(item)} className="flex w-full items-center gap-3 border-b px-5 py-4 text-left dark:border-slate-800"><span className="min-w-0 flex-1"><b className="block">{item.category}</b><small className="text-slate-400">{formatAppDate(item.date, { dateStyle: "short" })} · {item.description}</small></span><b className="text-blue-700">{formatRupiah(item.amount)}</b></button>) : <div className="px-5 py-16 text-center text-slate-500">Belum ada catatan {type === "INCOME" ? "pemasukan" : "pengeluaran"}.</div>}</Modal>;
}

function TransactionModal({ item, onClose, onChanged }: { item: Transaction; onClose: () => void; onChanged: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canEdit = ["MANUAL", "DYNA_AI", "OCR"].includes(item.source);
  const [editing, setEditing] = useState(false);
  const [type, setType] = useState(item.type);
  const [category, setCategory] = useState(item.category);
  const [amount, setAmount] = useState(String(item.amount));
  const [date, setDate] = useState(getAppDateKey(new Date(item.date)));
  const [description, setDescription] = useState(item.description);

  function cancelEditing() {
    setType(item.type);
    setCategory(item.category);
    setAmount(String(item.amount));
    setDate(getAppDateKey(new Date(item.date)));
    setDescription(item.description);
    setError("");
    setEditing(false);
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/transactions/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, category, amount: Number(amount), date, description }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perubahan transaksi belum tersimpan.");
      onChanged();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Perubahan transaksi belum tersimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Hapus transaksi ini?")) return;
    setBusy(true);
    const response = await fetch(`/api/transactions/${item.id}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) { setError(result.error || "Transaksi belum bisa dihapus. Coba lagi."); setBusy(false); return; }
    onChanged();
  }
  return <Modal onClose={onClose}><div className="p-5">
    <div className="flex items-start justify-between">
      <div><p className="text-sm font-bold text-blue-600">{type === "INCOME" ? "PEMASUKAN" : "PENGELUARAN"}</p><h2 className="mt-1 text-xl font-black">{editing ? "Edit transaksi" : category}</h2></div>
      <button onClick={onClose} aria-label="Tutup"><X/></button>
    </div>
    {editing ? <div className="mt-4 grid grid-cols-2 gap-3">
      <label className="text-xs font-bold text-slate-500">Tipe<select value={type} onChange={(event) => setType(event.target.value as Transaction["type"])} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"><option value="EXPENSE">Pengeluaran</option><option value="INCOME">Pemasukan</option></select></label>
      <label className="text-xs font-bold text-slate-500">Nominal<input type="number" min="1" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
      <label className="col-span-2 text-xs font-bold text-slate-500">Kategori<input value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
      <label className="col-span-2 text-xs font-bold text-slate-500">Tanggal<input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
      <label className="col-span-2 text-xs font-bold text-slate-500">Catatan<input value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-xl border p-2.5 text-sm text-slate-800 dark:bg-slate-900 dark:text-white"/></label>
    </div> : <>
      <p className="mt-5 text-3xl font-black">{formatRupiah(item.amount)}</p>
      <p className="mt-2 text-sm text-slate-500">{formatAppDate(item.date, { dateStyle: "medium", timeStyle: "short" })}</p>
      <p className="mt-4 rounded-2xl bg-blue-50 p-4 text-sm dark:bg-slate-800">{item.description || "Tidak ada catatan tambahan."}</p>
      {!canEdit && <p className="mt-3 text-xs text-slate-500">{item.source === "ASSET" ? "Transfer aset dikelola dari bagian Aset." : "Catatan yang terhubung ke tabungan atau kredit dikelola dari menu terkait."}</p>}
    </>}
    {error&&<p className="mt-3 text-sm text-red-600">{error}</p>}
    {item.source === "ASSET" && !editing ? <button onClick={onClose} className="mt-5 w-full rounded-xl border border-blue-100 py-3 font-bold text-blue-700">Tutup</button> : <div className="mt-5 grid grid-cols-2 gap-3">
      <button onClick={editing ? cancelEditing : onClose} className="rounded-xl border border-blue-100 py-3 font-bold text-blue-700">{editing ? "Batal" : "Tutup"}</button>
      {editing
        ? <button disabled={busy || !category.trim() || Number(amount) <= 0 || !date} onClick={() => void save()} className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-50"><Save size={16}/>{busy ? "Menyimpan…" : "Simpan perubahan"}</button>
        : <div className={`grid ${canEdit ? "grid-cols-2" : "grid-cols-1"} gap-2`}>{canEdit && <button disabled={busy} onClick={() => setEditing(true)} className="flex items-center justify-center gap-1 rounded-xl bg-blue-50 py-3 text-sm font-bold text-blue-700 disabled:opacity-50"><Pencil size={15}/>Edit</button>}<button disabled={busy} onClick={() => void remove()} className="rounded-xl bg-red-50 py-3 font-bold text-red-600 disabled:opacity-50">Hapus</button></div>}
    </div>}
  </div></Modal>;
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" onMouseDown={onClose}><section onMouseDown={(event) => event.stopPropagation()} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white shadow-2xl dark:bg-slate-900">{children}</section></div>;
}
