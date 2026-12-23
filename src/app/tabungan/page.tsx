"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, CalendarDays, History, PiggyBank, Plus, Target } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { formatAppDate, getAppDateKey, getCalendarDayDifference } from "@/lib/datetime";
import {
  Alert, Badge, Card, EmptyState, Field, Modal, Page, PageHeader, Progress, Segmented, Switch, buttonClass, fieldClass,
} from "@/components/ui";
import { AmountInput } from "@/components/AmountInput";

type Goal = {
  id: string; name: string; category: string; targetAmount: number; currentAmount: number; targetDate: string; priority: string;
  autoAllocateEnabled: boolean; autoAllocateDay: number | null; autoAllocateAmount: number;
  logs: { id: string; type: "DEPOSIT" | "WITHDRAW"; amount: number; createdAt: string; notes?: string | null }[];
};
type FundAsset = { id: string; name: string; balance: number };
type SavingsResponse = { today: string; walletBalance: number; assets: FundAsset[]; goals: Goal[] };
const WALLET = "wallet";
const categories = ["Liburan", "Pendidikan", "Rumah", "Kendaraan", "Elektronik", "Dana Darurat", "Hobi", "Lainnya"];
const priorityLabel: Record<string, string> = { HIGH: "Prioritas utama", MEDIUM: "Sedang", LOW: "Rendah" };

export default function TabunganPage() {
  const [data, setData] = useState<SavingsResponse>({ today: "", walletBalance: 0, assets: [], goals: [] });
  const [createOpen, setCreateOpen] = useState(false);
  const [transfer, setTransfer] = useState<{ goal: Goal; type: "DEPOSIT" | "WITHDRAW" } | null>(null);
  const [amount, setAmount] = useState("");
  const [fundSource, setFundSource] = useState(WALLET);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"goals" | "logs">("goals");
  const [goalName, setGoalName] = useState("");
  const [goalCategory, setGoalCategory] = useState("Dana Darurat");
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/savings");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tabungan belum bisa dimuat. Coba lagi.");
      setData({ ...result, assets: result.assets ?? [] });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Tabungan belum bisa dimuat. Coba lagi.");
    }
  }, []);
  // The promise updates state after the savings request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  const total = useMemo(() => data.goals.reduce((sum, goal) => sum + goal.currentAmount, 0), [data.goals]);
  const targetTotal = useMemo(() => data.goals.reduce((sum, goal) => sum + goal.targetAmount, 0), [data.goals]);
  const overallPercent = targetTotal > 0 ? Math.min(100, total / targetTotal * 100) : 0;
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
      setGoalName("");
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
        body: JSON.stringify({
          type: transfer.type,
          amount: Number(amount),
          notes: "Dari aplikasi TaQue",
          ...(fundSource === WALLET ? {} : { assetId: fundSource }),
        }),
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
    setFundSource(WALLET);
    setTransfer({ goal, type });
  }

  const recommendedPerDay = (goal: Goal) => {
    const days = Math.max(1, getCalendarDayDifference(data.today, goal.targetDate));
    return Math.max(0, Math.ceil((goal.targetAmount - goal.currentAmount) / days));
  };
  const selectedAsset = data.assets.find((asset) => asset.id === fundSource);
  const sourceName = selectedAsset?.name ?? "Dompet";
  const sourceBalance = selectedAsset ? selectedAsset.balance : data.walletBalance;
  const transferMax = !transfer
    ? 0
    : transfer.type === "DEPOSIT"
      ? Math.max(0, Math.min(sourceBalance, transfer.goal.targetAmount - transfer.goal.currentAmount))
      : transfer.goal.currentAmount;

  return (
    <Page>
      <PageHeader
        eyebrow="Target tabungan"
        title="Tabungan"
        description="Sisihkan uang bertahap untuk tujuan yang penting buatmu."
        actions={<button type="button" onClick={() => setCreateOpen(true)} className={buttonClass("primary")}><Plus size={18}/>Target baru</button>}
      />
      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <section aria-label="Ringkasan tabungan" className="ui-hero grid grid-cols-1 items-center gap-6 p-5 sm:grid-cols-[auto_1fr] sm:p-7">
        <div className="mx-auto grid size-36 place-items-center rounded-full p-2.5 sm:size-40" style={{ background: `conic-gradient(#f59a2a ${overallPercent}%, rgba(255,255,255,.14) 0)` }}>
          <div className="grid size-full place-items-center rounded-full bg-[#26135c] text-center">
            <div>
              <p className="text-3xl font-black tabular-nums">{Math.round(overallPercent)}%</p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">tercapai</p>
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-white/70">Total tabungan</p>
          <p className="mt-1 text-3xl font-black tabular-nums sm:text-4xl">{formatRupiah(total)}</p>
          <p className="mt-1 text-sm text-white/75">dari total target {formatRupiah(targetTotal)}</p>
          <dl className="mt-5 grid grid-cols-2 gap-2 sm:max-w-md sm:gap-3">
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-white/70">Saldo dompet</dt>
              <dd className="mt-1 truncate font-black tabular-nums">{formatRupiah(data.walletBalance)}</dd>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-white/70">Target aktif</dt>
              <dd className="mt-1 font-black tabular-nums">{data.goals.length}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="mb-4 mt-7 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-black">{view === "goals" ? "Target saya" : "Riwayat mutasi"}</h2>
        <Segmented
          label="Tampilan tabungan"
          value={view}
          onChange={setView}
          className="w-full sm:w-auto"
          options={[
            { value: "goals", label: <><Target size={15}/>Target</>, count: data.goals.length },
            { value: "logs", label: <><History size={15}/>Mutasi</>, count: allLogs.length },
          ]}
        />
      </div>

      {view === "logs" ? (
        <Card padded={false} className="overflow-hidden">
          {allLogs.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
              {allLogs.map((log) => (
                <li key={log.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${log.type === "DEPOSIT" ? "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"}`}>
                    {log.type === "DEPOSIT" ? <ArrowUpFromLine size={17}/> : <ArrowDownToLine size={17}/>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{log.type === "DEPOSIT" ? "Setor" : "Tarik"} · {log.goalName}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{formatAppDate(log.createdAt, { dateStyle: "medium", timeStyle: "short" })}</span>
                  </span>
                  <span className={`text-sm font-extrabold tabular-nums ${log.type === "DEPOSIT" ? "text-teal-700 dark:text-teal-300" : ""}`}>{log.type === "DEPOSIT" ? "+" : "−"}{formatRupiah(log.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <div className="p-5"><EmptyState icon={History} title="Belum ada mutasi" description="Setoran dan penarikan tabungan akan tercatat di sini."/></div>}
        </Card>
      ) : data.goals.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.goals.map((goal) => {
            const percent = goal.targetAmount > 0 ? Math.min(100, goal.currentAmount / goal.targetAmount * 100) : 0;
            return (
              <Card as="article" key={goal.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge>{goal.category}</Badge>
                      {goal.priority === "HIGH" && <Badge tone="warning">{priorityLabel.HIGH}</Badge>}
                    </div>
                    <h3 className="mt-2 truncate text-lg font-black">{goal.name}</h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><CalendarDays size={13}/>Target {formatAppDate(goal.targetDate, { dateStyle: "medium" })}</p>
                  </div>
                  <span className="text-xl font-black tabular-nums text-blue-800 dark:text-blue-200">{Math.round(percent)}%</span>
                </div>
                <div className="mt-4"><Progress value={percent} tone={percent >= 100 ? "income" : "brand"} label={`Progres ${goal.name}`}/></div>
                <div className="mt-2 flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span className="tabular-nums">{formatRupiah(goal.currentAmount)}</span>
                  <span className="tabular-nums">{formatRupiah(goal.targetAmount)}</span>
                </div>
                <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600 dark:bg-white/5 dark:text-slate-300">
                  Saran: <b className="text-slate-900 dark:text-white">{formatRupiah(recommendedPerDay(goal))}/hari</b>
                  {goal.autoAllocateEnabled && <> · otomatis {formatRupiah(goal.autoAllocateAmount)} tiap pemasukan</>}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 pt-0 sm:mt-auto sm:pt-4">
                  <button type="button" onClick={() => openTransfer(goal, "DEPOSIT")} className={buttonClass("primary")}><ArrowUpFromLine size={16}/>Setor</button>
                  <button type="button" disabled={goal.currentAmount <= 0} onClick={() => openTransfer(goal, "WITHDRAW")} className={buttonClass("secondary")}><ArrowDownToLine size={16}/>Tarik</button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={PiggyBank}
          title="Belum punya target tabungan"
          description="Mulai dari satu tujuan, lalu sisihkan sedikit demi sedikit."
          action={<button type="button" onClick={() => setCreateOpen(true)} className={buttonClass("primary")}><Plus size={17}/>Buat target tabungan</button>}
          className="bg-white/60 dark:bg-transparent"
        />
      )}

      {createOpen && (
        <Modal
          title="Target tabungan baru"
          description="Pilih template atau tulis tujuanmu sendiri."
          onClose={() => setCreateOpen(false)}
          footer={<>
            <button type="button" onClick={() => setCreateOpen(false)} className={buttonClass("secondary")}>Batal</button>
            <button type="submit" form="goal-create-form" disabled={busy} className={buttonClass("primary")}>{busy ? "Menyimpan…" : "Mulai menabung"}</button>
          </>}
        >
          <form id="goal-create-form" onSubmit={createGoal} className="space-y-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Template target tabungan">
              {[["Dana Darurat", "Dana Darurat"], ["Liburan", "Liburan"], ["Gadget", "Elektronik"]].map(([name, category]) => (
                <button key={name} type="button" onClick={() => { setGoalName(name); setGoalCategory(category); }} className={buttonClass("soft", "sm")}>{name}</button>
              ))}
            </div>
            <Field label="Nama target">
              <input name="name" required maxLength={70} value={goalName} onChange={(event) => setGoalName(event.target.value)} placeholder="Contoh: Liburan Bali, laptop baru..." className={fieldClass}/>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Target dana (Rp)">
                <AmountInput name="targetAmount" min={1} required placeholder="0" className={fieldClass}/>
              </Field>
              <Field label="Target tanggal">
                <input name="targetDate" type="date" required min={data.today ? getAppDateKey(new Date(data.today)) : undefined} className={fieldClass}/>
              </Field>
              <Field label="Kategori">
                <select name="category" value={goalCategory} onChange={(event) => setGoalCategory(event.target.value)} className={fieldClass}>{categories.map((category) => <option key={category}>{category}</option>)}</select>
              </Field>
              <Field label="Prioritas">
                <select name="priority" defaultValue="MEDIUM" className={fieldClass}><option value="MEDIUM">Sedang</option><option value="HIGH">Prioritas utama</option><option value="LOW">Rendah</option></select>
              </Field>
            </div>
            <Switch name="autoAllocateEnabled" label="Sisihkan otomatis tiap ada pemasukan" description="Dicatat sebagai pengeluaran tabungan agar saldo dompet tetap akurat."/>
            <Field label="Nominal per pemasukan (Rp)" hint="Dibatasi oleh nominal pemasukan dan sisa target.">
              <AmountInput name="autoAllocateAmount" min={0} placeholder="0" className={fieldClass}/>
            </Field>
          </form>
        </Modal>
      )}

      {transfer && (
        <Modal
          title={transfer.type === "DEPOSIT" ? "Setor tabungan" : "Tarik tabungan"}
          description={transfer.goal.name}
          onClose={() => setTransfer(null)}
          footer={<>
            <button type="button" onClick={() => setTransfer(null)} className={buttonClass("secondary")}>Batal</button>
            <button type="submit" form="goal-transfer-form" disabled={busy || Number(amount) <= 0} className={buttonClass("primary")}>{busy ? "Memproses…" : "Konfirmasi"}</button>
          </>}
        >
          <form id="goal-transfer-form" onSubmit={submitTransfer} className="space-y-4">
            <Field label={transfer.type === "DEPOSIT" ? "Sumber dana" : "Masukkan ke"}>
              <select value={fundSource} onChange={(event) => setFundSource(event.target.value)} className={fieldClass}>
                <option value={WALLET}>Dompet · {formatRupiah(data.walletBalance)}</option>
                {data.assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>{asset.name} · {formatRupiah(asset.balance)}</option>
                ))}
              </select>
            </Field>
            <Alert tone="info">{transfer.type === "DEPOSIT"
              ? `Saldo ${sourceName} tersedia ${formatRupiah(sourceBalance)}. Sisa menuju target ${formatRupiah(Math.max(0, transfer.goal.targetAmount - transfer.goal.currentAmount))}.`
              : `Saldo tabungan tersedia ${formatRupiah(transfer.goal.currentAmount)}. Dana akan masuk ke ${sourceName}.`}</Alert>
            <Field label={<span className="flex items-center justify-between">Nominal<button type="button" onClick={() => setAmount(String(transferMax))} className="text-xs font-bold text-blue-800 hover:underline dark:text-blue-200">Gunakan semua</button></span>}>
              <AmountInput autoFocus min={1} max={transferMax} required value={amount} onValueChange={setAmount} placeholder="0" className={`${fieldClass} text-lg font-bold`}/>
            </Field>
          </form>
        </Modal>
      )}
    </Page>
  );
}
