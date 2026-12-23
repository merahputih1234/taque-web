"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";

type Onboarding = {
  onboardingCompleted: boolean;
  onboardingGoal: string | null;
  jobTitle: string;
  monthlyIncome: number;
  dailyLimit: number;
  firstGoalName: string;
  firstGoalAmount: number;
  firstGoalTargetDate: string;
  reminderEnabled: boolean;
  recapEnabled: boolean;
  recapTime: string;
  phoneWa: string;
  name: string;
};

const goals = [
  { value: "expense-control", title: "Mengatur pengeluaran", description: "Tahu uangmu paling banyak dipakai untuk apa." },
  { value: "build-savings", title: "Mulai menabung", description: "Sisihkan uang untuk tujuan yang kamu pilih." },
  { value: "track-income", title: "Mencatat pemasukan", description: "Lihat uang yang masuk dan keluar." },
  { value: "manage-debt", title: "Mencatat utang dan piutang", description: "Ingat jumlah tagihan dan tanggal bayarnya." },
];

function getRecommendedDailyLimit(monthlyIncome: number) {
  return monthlyIncome > 0
    ? Math.max(1000, Math.round((monthlyIncome * 0.8 / 30) / 1000) * 1000)
    : 20000;
}

function getRecommendedGoalAmount(monthlyIncome: number) {
  return Math.max(100000, Math.round(monthlyIncome));
}

function getDefaultGoalDate() {
  const today = new Date();
  const target = new Date(today.getFullYear(), today.getMonth() + 6, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(today.getDate(), lastDay));
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}`;
}

function getTodayDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

const defaultOnboarding: Onboarding = {
  onboardingCompleted: false,
  onboardingGoal: "expense-control",
  jobTitle: "",
  monthlyIncome: 0,
  dailyLimit: 20000,
  firstGoalName: "Dana Darurat",
  firstGoalAmount: 100000,
  firstGoalTargetDate: "",
  reminderEnabled: true,
  recapEnabled: true,
  recapTime: "21:00",
  phoneWa: "",
  name: "",
};

export default function OnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState(defaultOnboarding);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/onboarding", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as Partial<Onboarding> & { error?: string };
        if (!response.ok) throw new Error(result.error || "Pengaturan awal belum bisa dimuat. Coba lagi.");
        const monthlyIncome = Number(result.monthlyIncome ?? 0);
        const dailyLimit = Number(result.dailyLimit ?? 0);
        setForm((current) => ({
          ...current,
          ...result,
          onboardingGoal: result.onboardingGoal || current.onboardingGoal,
          monthlyIncome,
          dailyLimit: dailyLimit > 0 ? dailyLimit : getRecommendedDailyLimit(monthlyIncome),
          firstGoalAmount: getRecommendedGoalAmount(monthlyIncome),
          firstGoalTargetDate: getDefaultGoalDate(),
          name: result.name === "Pengguna TaQue" ? "" : result.name || "",
        }));
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Pengaturan awal belum bisa dimuat. Coba lagi."))
      .finally(() => setLoading(false));
  }, []);

  function update<K extends keyof Onboarding>(key: K, value: Onboarding[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateMonthlyIncome(value: number) {
    setForm((current) => ({
      ...current,
      monthlyIncome: value,
      dailyLimit: getRecommendedDailyLimit(value),
      firstGoalAmount: getRecommendedGoalAmount(value),
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Pengaturanmu belum tersimpan. Coba lagi.");
      router.replace("/chat");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Pengaturanmu belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center p-6 text-sm text-slate-600 dark:text-slate-300">Sebentar, kami siapkan pengaturan awalmu...</main>;
  }

  const estimatedMonthlyBudget = form.dailyLimit * 30;
  const budgetExceedsIncome = form.monthlyIncome > 0 && estimatedMonthlyBudget > form.monthlyIncome;

  return (
    <main className="grid min-h-[100dvh] place-items-start bg-gradient-to-br from-blue-50 via-white to-indigo-100 p-3 pb-24 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950 sm:place-items-center sm:p-6">
      <section className="w-full max-w-2xl rounded-3xl border border-blue-100 bg-white p-4 shadow-xl shadow-blue-950/10 dark:border-slate-700 dark:bg-slate-900 sm:p-7">
        <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">Selamat datang di TaQue</p>
        <h1 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">Siapkan keuanganmu dalam 3 langkah</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Isi tujuan dan perkiraan pemasukanmu. TaQue akan menyarankan batas harian dan membuat target pertama yang bisa kamu sesuaikan.</p>
        <div className="mt-5 flex gap-2" aria-label={`Langkah ${step + 1} dari 3`}>
          {[0, 1, 2].map((item) => <span key={item} className={`h-1.5 flex-1 rounded-full ${item <= step ? "bg-blue-600" : "bg-blue-100 dark:bg-slate-700"}`} />)}
        </div>

        <form onSubmit={(event) => void submit(event)} className="mt-6">
          {step === 0 && (
            <fieldset>
              <legend className="text-lg font-bold">Apa tujuanmu dan berapa pemasukan rata-ratamu?</legend>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {goals.map((goal) => (
                  <label key={goal.value} className={`cursor-pointer rounded-2xl border p-4 transition ${form.onboardingGoal === goal.value ? "border-blue-600 bg-blue-50 dark:bg-slate-800" : "border-blue-100 hover:bg-blue-50/60 dark:border-slate-700 dark:hover:bg-slate-800"}`}>
                    <input type="radio" name="onboardingGoal" value={goal.value} checked={form.onboardingGoal === goal.value} onChange={() => update("onboardingGoal", goal.value)} className="sr-only" />
                    <span className="block font-bold">{goal.title}</span>
                    <span className="mt-1 block text-sm text-slate-500 dark:text-slate-400">{goal.description}</span>
                  </label>
                ))}
              </div>
              <label className="mt-4 block text-sm font-semibold">
                Perkiraan pemasukan per bulan (Rp)
                <AmountInput min={0} max={9999999999999} required value={form.monthlyIncome} onValueChange={(value) => updateMonthlyIncome(Number(value))} placeholder="0" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Isi 0 jika belum ada pemasukan tetap. Angka ini hanya untuk rekomendasi budget, bukan transaksi pemasukan di dompet.</p>
            </fieldset>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Batas pengeluaran dan target pertamamu</h2>
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                {form.monthlyIncome > 0
                  ? "Saran awal: 80% pemasukan untuk pengeluaran harian dan target Dana Darurat sebesar pemasukan bulanan (minimal Rp100.000) dengan tenggat 6 bulan. Silakan sesuaikan dengan kondisimu."
                  : "Karena pemasukan diisi 0, TaQue memakai angka awal Rp20.000 per hari dan target Rp100.000. Silakan sesuaikan dengan kondisimu."}
              </p>
              <label className="block text-sm font-semibold">
                Batas pengeluaran harian (Rp)
                <AmountInput min={0} max={9999999999999} required value={form.dailyLimit} onValueChange={(value) => update("dailyLimit", Number(value))} placeholder="0" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              {budgetExceedsIncome && (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
                  Batas ini setara sekitar {formatRupiah(estimatedMonthlyBudget)} per bulan, lebih besar dari pemasukanmu {formatRupiah(form.monthlyIncome)}. Pertimbangkan menurunkan batas harian.
                </p>
              )}
              <label className="block text-sm font-semibold">
                Nama target pertama
                <input value={form.firstGoalName} onChange={(event) => update("firstGoalName", event.target.value)} minLength={1} maxLength={70} required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <label className="block text-sm font-semibold">
                Target dana (Rp)
                <AmountInput min={1} max={9999999999999} required value={form.firstGoalAmount} onValueChange={(value) => update("firstGoalAmount", Number(value))} placeholder="0" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <label className="block text-sm font-semibold">
                Tenggat target
                <input type="date" min={getTodayDate()} value={form.firstGoalTargetDate} onChange={(event) => update("firstGoalTargetDate", event.target.value)} required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Mengubah pemasukan di langkah sebelumnya akan memperbarui saran batas dan nominal target.</p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Lengkapi profil dan pengingat</h2>
              <label className="block text-sm font-semibold">
                Nama pengguna
                <input autoFocus value={form.name} onChange={(event) => update("name", event.target.value)} minLength={2} maxLength={40} required placeholder="Contoh: Teman TaQue" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <label className="block text-sm font-semibold">
                Pekerjaan (opsional)
                <input value={form.jobTitle} onChange={(event) => update("jobTitle", event.target.value)} maxLength={80} placeholder="Contoh: Mahasiswa atau karyawan" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <label className="block text-sm font-semibold">
                Nomor WhatsApp (opsional, untuk Bot Dyna dan salam sambutan)
                <input type="tel" inputMode="tel" autoComplete="tel" value={form.phoneWa} onChange={(event) => update("phoneWa", event.target.value)} placeholder="6281234567890" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-blue-50 p-3 text-sm font-semibold dark:bg-slate-800">
                Pengingat untuk mencatat
                <input type="checkbox" checked={form.reminderEnabled} onChange={(event) => update("reminderEnabled", event.target.checked)} className="size-4 accent-blue-600" />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-blue-50 p-3 text-sm font-semibold dark:bg-slate-800">
                Rekap keuangan harian
                <input type="checkbox" checked={form.recapEnabled} onChange={(event) => update("recapEnabled", event.target.checked)} className="size-4 accent-blue-600" />
              </label>
              {form.recapEnabled && (
                <label className="block text-sm font-semibold">
                  Waktu rekap (WIB)
                  <input type="time" value={form.recapTime} onChange={(event) => update("recapTime", event.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
                </label>
              )}
              {form.phoneWa.trim() && <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Pastikan nomor memakai kode negara, misalnya 6281234567890. Dyna akan menyapa setelah bot terhubung.</p>}
            </div>
          )}

          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-blue-100 pt-4 dark:border-slate-800">
            <button type="button" disabled={step === 0 || busy} onClick={() => setStep((current) => Math.max(0, current - 1))} className="rounded-xl border border-blue-200 px-4 py-3 text-sm font-bold text-blue-700 disabled:opacity-40 dark:border-slate-700 dark:text-blue-300">
              Kembali
            </button>
            {step < 2 ? (
              <button
                type="button"
                disabled={busy || (step === 0 && (
                  !Number.isFinite(form.monthlyIncome)
                  || form.monthlyIncome < 0
                  || form.monthlyIncome > 9999999999999
                )) || (step === 1 && (
                  !Number.isFinite(form.dailyLimit)
                  || form.dailyLimit < 0
                  || form.dailyLimit > 9999999999999
                  || !form.firstGoalName.trim()
                  || !Number.isFinite(form.firstGoalAmount)
                  || form.firstGoalAmount <= 0
                  || form.firstGoalAmount > 9999999999999
                  || form.firstGoalTargetDate < getTodayDate()
                ))}
                onClick={() => setStep((current) => Math.min(2, current + 1))}
                className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                Lanjut
              </button>
            ) : (
              <button disabled={busy || form.name.trim().length < 2 || !form.firstGoalName.trim() || form.dailyLimit < 0 || form.dailyLimit > 9999999999999 || form.monthlyIncome < 0 || form.monthlyIncome > 9999999999999 || form.firstGoalAmount <= 0 || form.firstGoalAmount > 9999999999999 || form.firstGoalTargetDate < getTodayDate()} className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Menyimpan..." : "Selesaikan & mulai"}
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
