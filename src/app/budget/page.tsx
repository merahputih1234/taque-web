"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, CircleDollarSign, Lightbulb, Repeat, SlidersHorizontal, Wallet } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import {
  Alert, Badge, Card, CardHeader, EmptyState, Field, Modal, Page, PageHeader, Progress, buttonClass, fieldClass,
} from "@/components/ui";
import { AmountInput } from "@/components/AmountInput";

type CategoryBudget = { id: string; category: string; monthlyLimit: number; spent: number; remaining: number; suggestedMonthlyLimit: number };
type RecurringSuggestion = { title: string; category: string; amount: number; dayOfMonth: number; occurrences: number };
type RecurringExpense = { id: string; title: string; category: string; amount: number; dayOfMonth: number; active: boolean };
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
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [recurringSuggestions, setRecurringSuggestions] = useState<RecurringSuggestion[]>([]);
  const [savingRecurring, setSavingRecurring] = useState("");
  const load = useCallback(async () => {
    try {
      const [response, recurringResponse] = await Promise.all([fetch("/api/budget"), fetch("/api/recurring-expenses")]);
      const [result, recurringResult] = await Promise.all([response.json(), recurringResponse.json()]);
      if (!response.ok) throw new Error(result.error || "Anggaran belum bisa dimuat. Coba lagi sebentar.");
      if (!recurringResponse.ok) throw new Error(recurringResult.error || "Tagihan rutin belum bisa dimuat.");
      setData(result);
      setDaily(String(result.dailyLimit));
      setLimits(Object.fromEntries(result.categories.filter((item: CategoryBudget) => item.monthlyLimit > 0).map((item: CategoryBudget) => [item.category, String(item.monthlyLimit)])));
      setRecurring(recurringResult.routines);
      setRecurringSuggestions(recurringResult.suggestions);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Anggaran belum bisa dimuat. Coba lagi sebentar.");
    }
  }, []);
  // The promise updates state after the budget request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  const categories = useMemo(() => [...new Set([...initialCategories, ...data.categories.map((item) => item.category)])], [data.categories]);
  const ratio = data.dailyLimit > 0 ? Math.min(100, data.dailySpent / data.dailyLimit * 100) : 0;
  const limitedCategories = data.categories.filter((item) => item.monthlyLimit > 0);
  const categoryUsage = limitedCategories.length
    ? Math.round(limitedCategories.reduce((total, item) => total + Math.min(100, item.spent / item.monthlyLimit * 100), 0) / limitedCategories.length)
    : 0;
  const monthlyLimitTotal = limitedCategories.reduce((sum, item) => sum + item.monthlyLimit, 0);
  const monthlySpentTotal = limitedCategories.reduce((sum, item) => sum + item.spent, 0);

  function applySuggestion(category: CategoryBudget) {
    if (category.suggestedMonthlyLimit <= 0) return;
    setLimits((current) => ({ ...current, [category.category]: String(category.suggestedMonthlyLimit) }));
    setEditing(true);
    setExpanded(true);
  }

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

  async function addRecurring(suggestion: RecurringSuggestion) {
    setSavingRecurring(suggestion.title);
    setError("");
    try {
      const response = await fetch("/api/recurring-expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(suggestion),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tagihan rutin belum tersimpan.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Tagihan rutin belum tersimpan.");
    } finally {
      setSavingRecurring("");
    }
  }

  async function setRecurringActive(item: RecurringExpense) {
    setError("");
    try {
      const response = await fetch("/api/recurring-expenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, active: !item.active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Status tagihan rutin belum berubah.");
      await load();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Status tagihan rutin belum berubah.");
    }
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Budget"
        title="Anggaran"
        description="Batasi pengeluaran harian dan pantau limit bulanan per kategori."
        actions={<button type="button" onClick={() => setEditing(true)} className={buttonClass("primary")}><SlidersHorizontal size={17}/>Atur batas</button>}
      />
      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section aria-label="Batas harian" className="ui-hero p-5 sm:p-7 lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-white/70">Batas pengeluaran hari ini</p>
              <p className="mt-2 text-3xl font-black tabular-nums sm:text-4xl">{data.dailyLimit > 0 ? formatRupiah(data.dailyLimit) : "Belum diatur"}</p>
            </div>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10"><Wallet size={20}/></span>
          </div>
          <div className="mt-6"><Progress value={ratio} tone={ratio >= 100 ? "warning" : "light"} label="Pemakaian batas harian"/></div>
          <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs font-semibold text-white/80">
            <span>Terpakai {formatRupiah(data.dailySpent)} · {Math.round(ratio)}%</span>
            <span>Sisa {formatRupiah(Math.max(0, data.dailyLimit - data.dailySpent))}</span>
          </div>
        </section>

        <Card>
          <CardHeader title="Bulan ini" icon={CalendarClock} description="Gabungan kategori yang punya limit." className="!mb-4"/>
          <p className="text-2xl font-black tabular-nums">{formatRupiah(monthlySpentTotal)}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">dari limit {formatRupiah(monthlyLimitTotal)}</p>
          <div className="mt-4"><Progress value={categoryUsage} tone={categoryUsage >= 100 ? "warning" : "brand"} label="Rata-rata pemakaian limit kategori"/></div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Rata-rata pemakaian {categoryUsage}% · {limitedCategories.length} limit aktif</p>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Limit per kategori"
          description="Bandingkan pengeluaran bulan ini dengan limit tiap kategori."
          action={<Badge>{limitedCategories.length} limit aktif</Badge>}
        />
        {!data.categories.length ? (
          <EmptyState
            icon={CircleDollarSign}
            title="Belum ada limit kategori"
            description="Pasang batas belanja agar pengeluaran lebih terkontrol."
            action={<button type="button" onClick={() => setEditing(true)} className={buttonClass("primary")}>Atur limit sekarang</button>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {data.categories.map((item) => {
              const used = item.monthlyLimit > 0 ? Math.min(100, item.spent / item.monthlyLimit * 100) : 0;
              return (
                <article key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-bold">{item.category}</p>
                    {item.monthlyLimit > 0
                      ? <span className="text-sm font-black tabular-nums">{formatRupiah(item.monthlyLimit)}</span>
                      : <Badge tone="muted">Tanpa limit</Badge>}
                  </div>
                  {item.monthlyLimit > 0 ? <>
                    <div className="mt-3"><Progress value={used} tone={used >= 100 ? "warning" : "brand"} label={`Pemakaian ${item.category}`}/></div>
                    <div className="mt-2 flex justify-between text-xs text-slate-500 dark:text-slate-400"><span>Terpakai {formatRupiah(item.spent)}</span><span>{Math.round(used)}%</span></div>
                  </> : item.suggestedMonthlyLimit > 0 ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Saran: {formatRupiah(item.suggestedMonthlyLimit)}/bulan</span>
                      <button type="button" onClick={() => applySuggestion(item)} className={buttonClass("soft", "sm")}>Pakai saran</button>
                    </div>
                  ) : <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Terpakai {formatRupiah(item.spent)} bulan ini.</p>}
                </article>
              );
            })}
          </div>
        )}
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Langganan & tagihan rutin" icon={Repeat} description="TaQue mencari transaksi serupa di bulan berbeda. Jadwal dibuat setelah kamu memilihnya."/>
          {recurring.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-white/5 dark:border-white/10">
              {recurring.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-bold">{item.title}<Badge tone={item.active ? "success" : "muted"}>{item.active ? "Aktif" : "Nonaktif"}</Badge></p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.category} · sekitar {formatRupiah(item.amount)} · tanggal {item.dayOfMonth} tiap bulan</p>
                  </div>
                  <button type="button" onClick={() => void setRecurringActive(item)} className={buttonClass("secondary", "sm")}>{item.active ? "Nonaktifkan" : "Aktifkan"}</button>
                </li>
              ))}
            </ul>
          )}
          {recurringSuggestions.length > 0 ? (
            <div className={recurring.length ? "mt-5" : ""}>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pola yang terdeteksi</h3>
              <ul className="divide-y divide-slate-100 rounded-xl border border-dashed border-slate-300 dark:divide-white/5 dark:border-white/15">
                {recurringSuggestions.map((item) => (
                  <li key={`${item.category}-${item.title}-${item.dayOfMonth}`} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.category} · rata-rata {formatRupiah(item.amount)} · tanggal {item.dayOfMonth} · {item.occurrences} transaksi</p>
                    </div>
                    <button type="button" disabled={savingRecurring === item.title} onClick={() => void addRecurring(item)} className={buttonClass("primary", "sm")}>{savingRecurring === item.title ? "Menyimpan..." : "Jadikan rutin"}</button>
                  </li>
                ))}
              </ul>
            </div>
          ) : !recurring.length && (
            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-white/5 dark:text-slate-300">Belum ada pola bulanan yang cukup konsisten untuk disarankan.</p>
          )}
        </Card>

        <Card tone="subtle" as="aside">
          <span className="grid size-10 place-items-center rounded-xl bg-white text-amber-600 dark:bg-white/10 dark:text-amber-300"><Lightbulb size={19}/></span>
          <h2 className="mt-3 text-base font-black">Coba aturan 50/30/20</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Bagi penghasilan: 50% untuk kebutuhan, 30% untuk keinginan, dan 20% untuk tabungan serta dana darurat. Sesuaikan dengan keadaanmu, ya.</p>
        </Card>
      </div>

      {editing && (
        <Modal
          title="Atur batas anggaran"
          description="Batas harian dan limit bulanan per kategori."
          onClose={() => setEditing(false)}
          footer={<>
            <button type="button" onClick={() => setEditing(false)} className={buttonClass("secondary")}>Batal</button>
            <button type="button" disabled={busy} onClick={() => void save()} className={buttonClass("primary")}>{busy ? "Menyimpan…" : "Simpan batas"}</button>
          </>}
        >
          <Field label="Batas harian (Rp)" hint="Isi 0 jika tidak ingin memakai batas harian.">
            <AmountInput min={0} value={daily} onValueChange={setDaily} placeholder="0" className={fieldClass}/>
          </Field>
          <h3 className="mb-2 mt-6 text-sm font-extrabold">Limit bulanan per kategori</h3>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-white/5 dark:border-white/10">
            {(expanded ? categories : categories.slice(0, 4)).map((category) => {
              const suggestion = data.categories.find((item) => item.category === category)?.suggestedMonthlyLimit || 0;
              return (
                <li key={category} className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-[1fr_11rem] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{category}</p>
                    {suggestion > 0 && <button type="button" onClick={() => setLimits((current) => ({ ...current, [category]: String(suggestion) }))} className="text-xs font-bold text-blue-800 hover:underline dark:text-blue-200">Pakai saran {formatRupiah(suggestion)}</button>}
                  </div>
                  <AmountInput aria-label={`Limit ${category}`} min={0} placeholder="Tanpa limit" value={limits[category] ?? ""} onValueChange={(value) => setLimits({ ...limits, [category]: value })} className={`${fieldClass} !mt-0 text-right`}/>
                </li>
              );
            })}
          </ul>
          {categories.length > 4 && <button type="button" onClick={() => setExpanded((value) => !value)} className="mt-3 text-sm font-bold text-blue-800 hover:underline dark:text-blue-200">{expanded ? "Sembunyikan kategori" : `Lihat ${categories.length - 4} kategori lainnya`}</button>}
        </Modal>
      )}
    </Page>
  );
}
