"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Bot, Camera, ChevronRight, CreditCard,
  Eye, EyeOff, FileDown, Landmark, PiggyBank, Plus, ReceiptText, Search, Sparkles, Wallet, X,
  Pencil, Save, Trash2, History,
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
import {
  Alert, Card, CardHeader, EmptyState, Field, LiveClock, Modal, Page, Progress, Segmented, Skeleton,
  buttonClass, fieldClass,
} from "@/components/ui";
import { AmountInput } from "@/components/AmountInput";
import { AssetHistoryModal } from "@/components/AssetHistoryModal";

type Transaction = {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  date: string;
  description: string;
  source: string;
  isRead: boolean;
  /** An income or expense of a bank or e-wallet that is linked to its asset row, so it can be edited. */
  assetLinked?: boolean;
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
type Period = "today" | "week" | "month" | "all";
const periods: ReadonlyArray<{ value: Period; label: string }> = [
  { value: "today", label: "Hari ini" },
  { value: "week", label: "Minggu ini" },
  { value: "month", label: "Bulan ini" },
  { value: "all", label: "Semua" },
];

export default function Dashboard({ dashboardTitle, dashboardSubtitle }: { dashboardTitle: string; dashboardSubtitle: string }) {
  const [period, setPeriod] = useState<Period>("month");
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
  const [assetHistory, setAssetHistory] = useState<Asset | null>(null);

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
  const hidden = (value: number) => (showBalance ? formatRupiah(value) : "Rp ••••••");
  const periodLabel = periods.find((item) => item.value === period)?.label.toLowerCase() ?? "";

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
    <Page>
      <header className="mb-4 flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="ui-eyebrow">Dompet</h1>
        <LiveClock className="text-xs font-semibold text-slate-500 dark:text-slate-400"/>
      </header>

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Total kekayaan */}
          <section aria-label="Total kekayaan" className="ui-hero p-5 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-white/70">Total kekayaan</p>
                {loading && !data
                  ? <Skeleton className="mt-3 h-10 w-56 bg-white/15"/>
                  : <p className="mt-2 text-3xl font-black tabular-nums sm:text-4xl">{hidden(data?.totalWealth ?? 0)}</p>}
              </div>
              <button type="button" onClick={() => setShowBalance((value) => !value)} aria-label={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20">
                {showBalance ? <Eye size={18}/> : <EyeOff size={18}/>}
              </button>
            </div>
            <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { label: "Dompet", value: data?.walletBalance ?? 0, icon: Wallet },
                { label: "Tabungan", value: data?.totalSavings ?? 0, icon: PiggyBank },
                { label: "Aset", value: data?.totalAssets ?? 0, icon: Landmark },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="min-w-0 rounded-xl bg-white/10 px-3 py-2.5 sm:px-4 sm:py-3">
                  <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-white/70"><Icon size={13} className="shrink-0"/>{label}</dt>
                  <dd className="mt-1 break-words text-[13px] font-black leading-tight tabular-nums sm:text-base">{hidden(value)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setSearchOpen((value) => !value)} aria-label="Cari transaksi" aria-pressed={searchOpen} className={buttonClass("secondary", "icon")}><Search size={18}/></button>
            <a href={`/api/reports/pdf?period=${period}`} aria-label="Unduh laporan PDF" className={buttonClass("secondary", "icon")}><FileDown size={18}/></a>
            <button type="button" onClick={() => setQuickOpen(true)} className={buttonClass("primary", "md")}><Plus size={18}/>Catat transaksi</button>
          </div>

          {searchOpen && (
            <div className="ui-card flex items-center gap-2 px-4">
              <Search size={18} className="shrink-0 text-slate-400"/>
              <input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari kategori, catatan, atau nominal..." aria-label="Cari transaksi" className="min-w-0 flex-1 bg-transparent py-3.5 text-sm outline-none"/>
              <button type="button" onClick={() => { setSearch(""); setSearchOpen(false); }} aria-label="Tutup pencarian" className={buttonClass("ghost", "icon", "size-9")}><X size={17}/></button>
            </div>
          )}

          {/* Keterangan otomatis */}
          <Card className="!py-4">
            <p className="text-base font-black leading-snug text-slate-900 dark:text-white">{dashboardInsight.title}</p>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{dashboardInsight.subtitle}</p>
          </Card>
        </div>

        {/* Catatan Dyna */}
        <Card className="dyna-dashboard-card flex h-full items-center gap-3 overflow-hidden !py-4 sm:!py-5">
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-blue-700 dark:text-blue-200"><Sparkles size={13}/>Catatan Dyna</p>
            <p className="mt-2 text-sm font-semibold leading-6 text-slate-700 dark:text-slate-200">{dynaTip}</p>
            <Link href="/chat" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-blue-800 hover:underline dark:text-blue-200">Ngobrol dengan Dyna<ChevronRight size={15}/></Link>
          </div>
          <DynaRobot3D className="h-32 w-24 shrink-0 sm:h-36 sm:w-28" variant="compact"/>
        </Card>

        {/* Ringkasan periode */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Arus uang"
            description={`Pemasukan dan pengeluaran ${periodLabel}.`}
            className="!mb-4"
          />
          <Segmented label="Periode ringkasan" value={period} onChange={setPeriod} options={periods}/>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <FlowTile type="INCOME" amount={data?.totalIncome ?? 0} loading={loading} onClick={() => setActiveDetail("INCOME")}/>
            <FlowTile type="EXPENSE" amount={data?.totalExpense ?? 0} loading={loading} onClick={() => setActiveDetail("EXPENSE")}/>
          </div>
        </Card>

        {/* Target utama */}
        <Card className="h-full">
          <CardHeader title="Target tabungan" icon={PiggyBank} className="!mb-4"/>
          {data?.prioritySaving ? (
            <Link href="/tabungan" className="block rounded-xl hover:opacity-90">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-bold">{data.prioritySaving.name}</p>
                <p className="text-sm font-black text-blue-800 dark:text-blue-200">{Math.round(data.prioritySaving.currentAmount / data.prioritySaving.targetAmount * 100)}%</p>
              </div>
              <div className="mt-3"><Progress value={data.prioritySaving.currentAmount / data.prioritySaving.targetAmount * 100} label="Progres target utama"/></div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{hidden(data.prioritySaving.currentAmount)} dari {hidden(data.prioritySaving.targetAmount)}</p>
            </Link>
          ) : (
            <div>
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">Belum ada target. Mulai dari satu tujuan kecil.</p>
              <Link href="/tabungan" className={buttonClass("soft", "sm", "mt-3")}><Plus size={15}/>Buat target</Link>
            </div>
          )}
        </Card>

        {/* Riwayat transaksi */}
        <Card padded={false} className="order-last overflow-hidden lg:order-none lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
            <div>
              <h2 className="text-lg font-black">Riwayat transaksi</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{search ? `${visibleTransactions.length} hasil untuk “${search}”` : `Transaksi ${periodLabel}`}</p>
            </div>
          </div>
          {loading && !data ? (
            <div className="space-y-2 px-5 pb-5 sm:px-6">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-14"/>)}</div>
          ) : !visibleTransactions.length ? (
            <div className="px-5 pb-5 sm:px-6">
              <EmptyState
                icon={ReceiptText}
                title={search ? "Tidak ada transaksi yang cocok" : "Belum ada transaksi"}
                description={search ? "Coba kata kunci atau nominal lain." : "Transaksi yang kamu catat akan muncul di sini."}
                action={!search && <button type="button" onClick={() => setQuickOpen(true)} className={buttonClass("primary", "md")}><Plus size={17}/>Catat transaksi</button>}
              />
            </div>
          ) : (
            <div className="pb-2">
              {groupedTransactions.map(([day, items]) => (
                <div key={day}>
                  <h3 className="border-y border-slate-100 bg-slate-50/80 px-5 py-2 text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:border-white/5 dark:bg-white/[.03] dark:text-slate-400 sm:px-6">
                    {formatAppDate(day, { weekday: "long", day: "numeric", month: "long" })}
                  </h3>
                  <ul className="divide-y divide-slate-100 dark:divide-white/5">
                    {items.map((item) => (
                      <li key={item.id}>
                        <button type="button" onClick={() => void openTransaction(item)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5 sm:px-6">
                          <TypeIcon type={item.type}/>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2 text-sm font-bold">
                              <span className="truncate">{item.category}</span>
                              {!item.isRead && <span aria-label="Belum dibaca" className="size-2 shrink-0 rounded-full bg-amber-500"/>}
                            </span>
                            <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{item.description || "Tanpa catatan"}</span>
                          </span>
                          <span className={`whitespace-nowrap text-sm font-extrabold tabular-nums ${item.type === "INCOME" ? "text-teal-700 dark:text-teal-300" : "text-slate-800 dark:text-slate-100"}`}>
                            {item.type === "INCOME" ? "+" : "−"}{formatRupiah(item.amount)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Aset & pintasan */}
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Aset"
              icon={Landmark}
              description="Rekening, e-wallet, emas, atau investasi. Pindah dana tidak mengubah total kekayaan."
              className="!mb-4"
            />
            {data?.assets.length ? (
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {data.assets.map((asset) => (
                  <li key={asset.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      {(asset.category === "BANK_ACCOUNT" || asset.category === "EWALLET")
                        ? <ProviderMark providerCode={asset.providerCode} name={asset.name}/>
                        : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-white/10 dark:text-blue-200"><Landmark size={17}/></span>}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{asset.name}</p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">{assetCategoryDescription(asset)}</p>
                      </div>
                      <p className="text-sm font-black tabular-nums">{hidden(asset.balance)}</p>
                    </div>
                    <div className="mt-2.5 flex gap-2 pl-[3.25rem]">
                      <button type="button" disabled={(data?.walletBalance ?? 0) <= 0} onClick={() => setAssetTransfer({ asset, type: "DEPOSIT" })} className={buttonClass("soft", "sm")}><ArrowRightLeft size={14}/>Isi</button>
                      <button type="button" disabled={asset.balance <= 0} onClick={() => setAssetTransfer({ asset, type: "WITHDRAW" })} className={buttonClass("secondary", "sm")}><ArrowDownLeft size={14}/>Tarik</button>
                      <button type="button" onClick={() => setAssetHistory(asset)} className={buttonClass("ghost", "sm")}><History size={14}/>Riwayat</button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : loading ? <Skeleton className="h-16"/> : (
              <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-white/5 dark:text-slate-300">Belum ada aset. Tambahkan rekening atau e-wallet untuk mencatat saldonya.</p>
            )}
            <button type="button" onClick={() => setAssetCreateOpen(true)} className={buttonClass("secondary", "md", "mt-4 w-full")}><Plus size={16}/>Tambah aset</button>
          </Card>

          <Link href="/kredit" className="ui-card flex items-center gap-3 p-4 transition-colors hover:border-blue-200 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-white/10 dark:text-blue-200"><CreditCard size={18}/></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">Utang & piutang</span>
              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                {data?.nearestCredit ? `${data.nearestCredit.title} · jatuh tempo ${formatAppDate(data.nearestCredit.dueDate, { day: "numeric", month: "short" })}` : "Kelola tagihan dan cicilan"}
              </span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-slate-400"/>
          </Link>
        </div>
      </div>

      {quickOpen && <QuickSheet onClose={() => setQuickOpen(false)} onSelect={(value) => { setQuickOpen(false); setMode(value); }}/>}
      {mode && <RecordingModal mode={mode} onClose={() => setMode(null)} onSaved={() => { setMode(null); void load(); }}/>}
      {activeDetail && <TransactionListModal type={activeDetail} periodLabel={periodLabel} transactions={data?.transactions ?? []} onClose={() => setActiveDetail(null)} onSelect={(item) => { setActiveDetail(null); void openTransaction(item); }}/>}
      {transaction && <TransactionModal item={transaction} onClose={() => setTransaction(null)} onChanged={() => { setTransaction(null); void load(); }}/>}
      {assetCreateOpen && <AssetCreateModal onClose={() => setAssetCreateOpen(false)} onSaved={() => { setAssetCreateOpen(false); void load(); }}/>}
      {assetHistory && <AssetHistoryModal asset={assetHistory} onClose={() => setAssetHistory(null)} onChanged={() => void load()}/>}
      {assetTransfer && <AssetTransferModal asset={assetTransfer.asset} type={assetTransfer.type} walletBalance={data?.walletBalance ?? 0} onClose={() => setAssetTransfer(null)} onSaved={() => { setAssetTransfer(null); void load(); }}/>}
    </Page>
  );
}

function TypeIcon({ type }: { type: Transaction["type"] }) {
  return type === "INCOME"
    ? <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"><ArrowDownLeft size={18}/></span>
    : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300"><ArrowUpRight size={18}/></span>;
}

function FlowTile({ type, amount, loading, onClick }: { type: Transaction["type"]; amount: number; loading: boolean; onClick: () => void }) {
  const income = type === "INCOME";
  return (
    <button type="button" onClick={onClick} className="group flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 p-4 text-left transition-colors hover:border-blue-300 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5">
      <span className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{income ? "Pemasukan" : "Pengeluaran"}</span>
        <TypeIcon type={type}/>
      </span>
      {loading ? <Skeleton className="h-7 w-28"/> : <span className={`truncate text-lg font-black tabular-nums sm:text-2xl ${income ? "text-teal-700 dark:text-teal-300" : "text-slate-900 dark:text-white"}`}>{formatRupiah(amount)}</span>}
      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-blue-800 dark:text-blue-200">Lihat rincian<ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5"/></span>
    </button>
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
  const isOtherProvider = providerCode === "BANK_OTHER" || providerCode === "WALLET_OTHER";
  const canSave = Boolean(name.trim()) && (!isAccountAsset || (providerCode && initialBalance.trim() !== ""));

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

  return (
    <Modal
      title="Tambah aset"
      description="Rekening bank dan e-wallet dicatat terpisah dari saldo dompet."
      onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={buttonClass("secondary")}>Batal</button>
        <button type="submit" form="asset-create-form" disabled={busy || !canSave} className={buttonClass("primary")}>{busy ? "Menyimpan…" : "Tambah aset"}</button>
      </>}
    >
      <form id="asset-create-form" onSubmit={(event) => void save(event)} className="space-y-4">
        <Field label="Jenis aset">
          <select value={category} onChange={(event) => { setCategory(event.target.value as Asset["category"]); setProviderCode(null); }} className={fieldClass}>
            <option value="BANK_ACCOUNT">Rekening bank</option>
            <option value="EWALLET">E-wallet</option>
            <option value="DEPOSIT">Deposito</option>
            <option value="INVESTMENT">Investasi</option>
            <option value="GOLD">Emas</option>
            <option value="OTHER">Lainnya</option>
          </select>
        </Field>
        {isAccountAsset && <>
          <div>
            <label className="block text-sm font-semibold" htmlFor="asset-provider-search">Pilih {providerKind === "BANK" ? "bank" : "e-wallet"}</label>
            <input id="asset-provider-search" value={providerSearch} onChange={(event) => setProviderSearch(event.target.value)} placeholder={`Cari ${providerKind === "BANK" ? "bank" : "e-wallet"}...`} className={fieldClass}/>
            <div role="group" aria-label={providerKind === "BANK" ? "Pilihan bank" : "Pilihan e-wallet"} className="mt-2 grid max-h-52 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
              {filteredProviders.map((provider) => (
                <button key={provider.code} type="button" aria-label={`Pilih ${provider.name}`} aria-pressed={providerCode === provider.code} onPointerDown={() => setProviderCode(provider.code)} onClick={() => setProviderCode(provider.code)} className={`flex min-w-0 touch-manipulation items-center gap-2 rounded-xl border p-2 text-left transition-colors ${providerCode === provider.code ? "border-blue-700 bg-blue-50 dark:border-blue-300 dark:bg-white/10" : "border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"}`}>
                  <ProviderMark providerCode={provider.code} name={provider.name} large/>
                  <span className="truncate text-xs font-bold">{provider.name}</span>
                </button>
              ))}
              {!filteredProviders.length && <p className="col-span-full py-3 text-center text-sm text-slate-500">Penyedia tidak ditemukan.</p>}
            </div>
          </div>
          <Field label={isOtherProvider ? "Nama bank/e-wallet" : "Nama rekening/e-wallet"}>
            <input required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder={isOtherProvider ? "Contoh: Penyedia lainnya" : "Contoh: Akun utama"} className={fieldClass}/>
          </Field>
          <Field label="Saldo saat ini" hint="Saldo awal tidak membuat transaksi dan tidak mengubah saldo dompet.">
            <AmountInput required min={0} max={9999999999999.99} allowDecimal value={initialBalance} onValueChange={setInitialBalance} placeholder="0" className={fieldClass}/>
          </Field>
        </>}
        {!isAccountAsset && (
          <Field label="Nama aset">
            <input autoFocus required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="Contoh: Emas atau deposito" className={fieldClass}/>
          </Field>
        )}
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </Modal>
  );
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

  return (
    <Modal
      title={isDeposit ? "Pindah dana ke aset" : "Tarik ke dompet"}
      description={asset.name}
      onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={buttonClass("secondary")}>Batal</button>
        <button type="submit" form="asset-transfer-form" disabled={busy || Number(amount) <= 0 || Number(amount) > maxAmount} className={buttonClass("primary")}>{busy ? "Memproses…" : "Konfirmasi"}</button>
      </>}
    >
      <form id="asset-transfer-form" onSubmit={(event) => void save(event)} className="space-y-4">
        <Alert tone="info">{isDeposit ? `Saldo dompet tersedia ${formatRupiah(walletBalance)}.` : `Saldo aset tersedia ${formatRupiah(asset.balance)}.`} Total kekayaan tetap sama.</Alert>
        <Field label={<span className="flex items-center justify-between">Nominal<button type="button" disabled={maxAmount <= 0} onClick={() => setAmount(String(maxAmount))} className="text-xs font-bold text-blue-800 hover:underline disabled:opacity-50 dark:text-blue-200">Gunakan semua</button></span>}>
          <AmountInput autoFocus required min={0.01} max={maxAmount} allowDecimal value={amount} onValueChange={setAmount} placeholder="0" className={`${fieldClass} text-lg font-bold`}/>
        </Field>
        <Field label="Catatan (opsional)">
          <input maxLength={200} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Contoh: beli emas" className={fieldClass}/>
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </Modal>
  );
}

function QuickSheet({ onClose, onSelect }: { onClose: () => void; onSelect: (value: "manual" | "dyna" | "ocr") => void }) {
  const options = [
    { value: "manual" as const, label: "Catat manual", description: "Isi pemasukan atau pengeluaran sendiri", icon: Plus },
    { value: "dyna" as const, label: "Tulis ke Dyna", description: "Contoh: “makan siang 25rb”", icon: Bot },
    { value: "ocr" as const, label: "Scan struk", description: "Foto struk, Dyna membacanya", icon: Camera },
  ];
  return (
    <Modal title="Catat transaksi" description="Pilih cara yang paling praktis." onClose={onClose}>
      <div className="-mx-2 space-y-1">
        {options.map(({ value, label, description, icon: Icon }) => (
          <button key={value} type="button" onClick={() => onSelect(value)} className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-white/10 dark:text-blue-200"><Icon size={20}/></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{label}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{description}</span></span>
            <ChevronRight size={18} className="shrink-0 text-slate-400"/>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function TransactionListModal({ type, periodLabel, transactions, onClose, onSelect }: { type: "INCOME" | "EXPENSE"; periodLabel: string; transactions: Transaction[]; onClose: () => void; onSelect: (item: Transaction) => void }) {
  const items = transactions.filter((item) => item.type === type);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  return (
    <Modal title={type === "INCOME" ? "Rincian pemasukan" : "Rincian pengeluaran"} description={`${items.length} transaksi ${periodLabel} · ${formatRupiah(total)}`} onClose={onClose}>
      {items.length ? (
        <ul className="-mx-5 divide-y divide-slate-100 dark:divide-white/5 sm:-mx-6">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onSelect(item)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 sm:px-6">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{item.category}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{formatAppDate(item.date, { dateStyle: "medium" })}{item.description ? ` · ${item.description}` : ""}</span>
                </span>
                <span className="text-sm font-extrabold tabular-nums">{formatRupiah(item.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title={`Belum ada ${type === "INCOME" ? "pemasukan" : "pengeluaran"}`} description="Coba pilih periode lain."/>}
    </Modal>
  );
}

function TransactionModal({ item, onClose, onChanged }: { item: Transaction; onClose: () => void; onChanged: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isAssetEntry = item.source === "ACCOUNT" && Boolean(item.assetLinked);
  const canEdit = ["MANUAL", "DYNA_AI", "OCR"].includes(item.source) || isAssetEntry;
  const canDelete = item.source !== "ASSET" && (item.source !== "ACCOUNT" || isAssetEntry);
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

  const footer = editing ? <>
    <button type="button" onClick={cancelEditing} className={buttonClass("secondary")}>Batal</button>
    <button type="button" disabled={busy || !category.trim() || Number(amount) <= 0 || !date} onClick={() => void save()} className={buttonClass("primary")}><Save size={16}/>{busy ? "Menyimpan…" : "Simpan perubahan"}</button>
  </> : <>
    {canDelete && <button type="button" disabled={busy} onClick={() => void remove()} className={buttonClass("ghost", "md", "mr-auto text-red-600 dark:text-red-300")}><Trash2 size={16}/>Hapus</button>}
    {canEdit && <button type="button" disabled={busy} onClick={() => setEditing(true)} className={buttonClass("secondary")}><Pencil size={15}/>Edit</button>}
    <button type="button" onClick={onClose} className={buttonClass("primary")}>Tutup</button>
  </>;

  return (
    <Modal
      title={editing ? "Edit transaksi" : item.category}
      description={type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
      onClose={onClose}
      footer={footer}
    >
      {editing ? (
        <div className="grid grid-cols-2 gap-4">
          {!isAssetEntry && <Field label="Tipe"><select value={type} onChange={(event) => setType(event.target.value as Transaction["type"])} className={fieldClass}><option value="EXPENSE">Pengeluaran</option><option value="INCOME">Pemasukan</option></select></Field>}
          <Field label="Nominal" className={isAssetEntry ? "col-span-2" : undefined}><AmountInput min={1} value={amount} onValueChange={setAmount} placeholder="0" className={fieldClass}/></Field>
          <Field label="Kategori" className="col-span-2"><input value={category} onChange={(event) => setCategory(event.target.value)} className={fieldClass}/></Field>
          <Field label="Tanggal" className="col-span-2"><input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass}/></Field>
          <Field label="Catatan" className="col-span-2"><input value={description} onChange={(event) => setDescription(event.target.value)} className={fieldClass}/></Field>
        </div>
      ) : (
        <div>
          <p className={`text-3xl font-black tabular-nums ${item.type === "INCOME" ? "text-teal-700 dark:text-teal-300" : ""}`}>{item.type === "INCOME" ? "+" : "−"}{formatRupiah(item.amount)}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{formatAppDate(item.date, { dateStyle: "full", timeStyle: "short" })}</p>
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 dark:bg-white/5">{item.description || "Tidak ada catatan tambahan."}</p>
          {isAssetEntry && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Tercatat di aset. Mengubah atau menghapusnya ikut menyesuaikan saldo aset.</p>}
          {!canEdit && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{item.source === "ASSET" ? "Transfer aset dikelola dari bagian Aset." : "Catatan yang terhubung ke tabungan atau kredit dikelola dari menu terkait."}</p>}
        </div>
      )}
      {error && <Alert tone="error" className="mt-4">{error}</Alert>}
    </Modal>
  );
}
