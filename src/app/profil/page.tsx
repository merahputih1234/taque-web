"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import { ArrowRight, Bell, BookOpen, BriefcaseBusiness, CalendarDays, Camera, CircleHelp, CreditCard, Download, MessageCircle, Monitor, Moon, Pencil, PiggyBank, Sun, Trash2, UserRound, Wallet } from "lucide-react";
import SignOutButton from "@/components/SignOutButton";
import AccountSecuritySettings from "@/components/AccountSecuritySettings";
import AccountDeletionSettings from "@/components/AccountDeletionSettings";
import FinanceResetSettings from "@/components/FinanceResetSettings";
import { getDailyBudgetSummary } from "@/lib/finance-insights";
import { formatRupiah } from "@/lib/format";

type Profile = {
  email: string;
  hasPassword: boolean;
  name: string;
  jobTitle?: string;
  phoneWa?: string;
  monthlyIncome: number;
  dailyLimit: number;
  reminderEnabled: boolean;
  recapEnabled: boolean;
  recapTime: string;
  streakCount: number;
};

type AuthSession = {
  user?: {
    email?: string | null;
  };
};

export default function ProfilPage() {
  const { theme, setTheme } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [error, setError] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const photoUrlRef = useRef<string | null>(null);
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState<{ monthlyIncome: number; dailyLimit: number } | null>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Profil belum bisa dibuka. Coba lagi.");
        setProfile(result);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Profil belum bisa dibuka. Coba lagi."));
  }, []);

  useEffect(() => {
    let active = true;

    fetch("/api/profile/photo", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 404) return null;
        if (!response.ok) {
          const result = await response.json() as { error?: string };
          throw new Error(result.error || "Foto profil belum bisa dimuat.");
        }
        return response.blob();
      })
      .then((blob) => {
        if (!active || !blob) return;
        const objectUrl = URL.createObjectURL(blob);
        if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
        photoUrlRef.current = objectUrl;
        setPhotoUrl(objectUrl);
      })
      .catch((photoLoadError: unknown) => {
        if (active) setPhotoError(photoLoadError instanceof Error ? photoLoadError.message : "Foto profil belum bisa dimuat.");
      });

    return () => {
      active = false;
    };
  }, [photoRefreshKey]);

  useEffect(() => () => {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
  }, []);

  useEffect(() => {
    fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) throw new Error("Informasi akunmu belum bisa dimuat.");
        const session = await response.json() as AuthSession;
        const email = session.user?.email?.trim();
        if (!email) throw new Error("Email akun belum tersedia.");
        setAccountEmail(email);
      })
      .catch((e: unknown) => setSessionError(e instanceof Error ? e.message : "Informasi akunmu belum bisa dimuat."))
      .finally(() => setSessionLoading(false));
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const form = new FormData(event.currentTarget);
    const body = {
      name: String(form.get("name")),
      jobTitle: String(form.get("jobTitle") || ""),
      phoneWa: String(form.get("phoneWa") || ""),
      monthlyIncome: Number(form.get("monthlyIncome") || 0),
      dailyLimit: Number(form.get("dailyLimit") || 0),
      reminderEnabled: form.get("reminderEnabled") === "on",
      recapEnabled: form.get("recapEnabled") === "on",
      recapTime: String(form.get("recapTime")),
    };
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perubahan profil belum tersimpan. Coba lagi.");
      setProfile(result);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Perubahan profil belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setPhotoBusy(true);
    setPhotoError("");
    setPhotoMessage("");
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Ukuran foto maksimal 2 MB.");
      const body = new FormData();
      body.append("photo", file);
      const response = await fetch("/api/profile/photo", { method: "POST", body });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Foto profil belum tersimpan. Coba lagi.");
      setPhotoRefreshKey((current) => current + 1);
      setPhotoMessage(result.message || "Foto profil sudah diperbarui.");
    } catch (photoUploadError) {
      setPhotoError(photoUploadError instanceof Error ? photoUploadError.message : "Foto profil belum tersimpan. Coba lagi.");
    } finally {
      input.value = "";
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    setPhotoError("");
    setPhotoMessage("");
    try {
      const response = await fetch("/api/profile/photo", { method: "DELETE" });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Foto profil belum bisa dihapus. Coba lagi.");
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = null;
      setPhotoUrl(null);
      setPhotoMessage(result.message || "Foto profil sudah dihapus.");
    } catch (photoDeleteError) {
      setPhotoError(photoDeleteError instanceof Error ? photoDeleteError.message : "Foto profil belum bisa dihapus. Coba lagi.");
    } finally {
      setPhotoBusy(false);
    }
  }

  if (!profile) return <main className="mx-auto max-w-3xl p-6">{error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : "Sebentar, profilmu sedang dibuka..."}</main>;
  const budgetSummary = getDailyBudgetSummary(
    budgetDraft?.dailyLimit ?? profile.dailyLimit,
    budgetDraft?.monthlyIncome ?? profile.monthlyIncome,
  );
  const links = [
    { href: "/dompet", label: "Dompet & transaksi", description: "Lihat saldo dan riwayat", icon: Wallet },
    { href: "/tabungan", label: "Target tabungan", description: "Pantau progres celengan", icon: PiggyBank },
    { href: "/budget", label: "Anggaran harian & kategori bulanan", description: "Kontrol pengeluaran harian dan ringkasan limit kategori bulanan", icon: CalendarDays },
    { href: "/kredit", label: "Utang & piutang", description: "Kelola tagihan dan cicilan", icon: CreditCard },
    { href: "/chat", label: "Chat Dyna", description: "Catat transaksi dengan chat", icon: BookOpen },
  ];

  return (
    <main className="mx-auto min-h-screen max-w-6xl bg-blue-50/60 p-4 pb-24 dark:bg-slate-950 sm:p-6">
      <Link href="/dompet" className="text-sm font-semibold text-blue-700">← Dashboard</Link>
      <header className="glass-panel glass-tint-brand mt-4 flex flex-col gap-5 rounded-3xl bg-gradient-to-br from-blue-800 via-blue-700 to-teal-500 p-4 text-white shadow-lg shadow-blue-200/50 dark:shadow-none sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <div className="relative size-24 shrink-0 rounded-full border-4 border-white/80 bg-white/15 shadow-md sm:size-28">
            {photoUrl ? (
              <Image src={photoUrl} alt="Foto profil" width={112} height={112} unoptimized className="size-full rounded-full object-cover" />
            ) : (
              <span className="grid size-full place-items-center rounded-full text-white/90"><UserRound size={48} strokeWidth={1.5} /></span>
            )}
            <label htmlFor="profile-photo-input" aria-label="Pilih foto profil" title="Pilih foto profil" className={`absolute bottom-0 right-0 grid size-9 cursor-pointer place-items-center rounded-full border-2 border-blue-700 bg-white text-blue-800 shadow ${photoBusy ? "pointer-events-none opacity-60" : ""}`}>
              <Camera size={17} />
            </label>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-blue-100">PENGATURAN AKUN</p>
            <h1 className="mt-1 break-words text-2xl font-black sm:text-3xl">{profile.name}</h1>
            <p className="mt-1 text-sm text-blue-100">{profile.jobTitle || "Mengatur keuangan pribadi"}</p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs"><span aria-hidden>🔥</span> {profile.streakCount} hari aktif mencatat transaksi</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <input id="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(event) => void uploadPhoto(event)} className="sr-only" />
          <label htmlFor="profile-photo-input" className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold transition hover:bg-white/20 ${photoBusy ? "pointer-events-none opacity-60" : ""}`}>
            <Pencil size={16} /> {photoBusy ? "Mengunggah..." : "Ganti foto"}
          </label>
          {photoUrl && (
            <button type="button" onClick={() => void removePhoto()} disabled={photoBusy} className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/90 hover:bg-white/10 disabled:opacity-60">
              <Trash2 size={16} /> Hapus
            </button>
          )}
        </div>
        {(photoError || photoMessage) && (
          <p role={photoError ? "alert" : "status"} className={`rounded-xl px-3 py-2 text-sm sm:w-full ${photoError ? "bg-red-950/30 text-white" : "bg-white/15 text-white"}`}>
            {photoError || photoMessage}
          </p>
        )}
      </header>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <form onSubmit={(event) => void save(event)} onChange={(event) => {
        setSaved(false);
        const form = event.currentTarget;
        setBudgetDraft({
          monthlyIncome: Number(new FormData(form).get("monthlyIncome") || 0),
          dailyLimit: Number(new FormData(form).get("dailyLimit") || 0),
        });
      }} className="mt-5 grid gap-4 xl:grid-cols-2">
        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
          <h2 className="text-lg font-black">Profil & Pengingat</h2>
          <label className="block text-sm font-semibold">Nama<input name="name" defaultValue={profile.name} required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" /></label>
          <label className="block text-sm font-semibold"><span className="inline-flex items-center gap-2"><BriefcaseBusiness size={15} /> Pekerjaan</span><input name="jobTitle" defaultValue={profile.jobTitle || ""} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" placeholder="Contoh: Karyawan" /></label>
          <label className="block text-sm font-semibold">Perkiraan pemasukan per bulan (Rp)<input name="monthlyIncome" defaultValue={profile.monthlyIncome} min="0" step="1" type="number" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" /></label>
          <p className="-mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">Dipakai untuk rekomendasi anggaran; tidak dicatat sebagai transaksi pemasukan.</p>
          <label className="block text-sm font-semibold">Batas pengeluaran harian (Rp)<input name="dailyLimit" defaultValue={profile.dailyLimit} min="0" type="number" className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" /></label>
          {budgetSummary.exceedsIncome && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
              Batas harianmu setara sekitar {formatRupiah(budgetSummary.estimatedMonthlySpend)} per bulan, lebih besar dari pemasukan {formatRupiah(budgetDraft?.monthlyIncome ?? profile.monthlyIncome)}. Selisih perkiraannya {formatRupiah(budgetSummary.monthlyShortfall)}.
            </p>
          )}
          <label className="flex items-center justify-between gap-3 rounded-xl bg-blue-50 p-3 text-sm font-semibold dark:bg-slate-800">
            <span className="flex items-center gap-2"><Bell size={16} /> Pengingat untuk mencatat</span>
            <span className="relative inline-flex">
              <input name="reminderEnabled" type="checkbox" defaultChecked={profile.reminderEnabled} className="peer sr-only" />
              <span className="relative h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-blue-700 after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
            </span>
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-blue-50 p-3 text-sm font-semibold dark:bg-slate-800">
            <span className="flex items-center gap-2"><CalendarDays size={16} /> Rekap keuangan harian</span>
            <span className="relative inline-flex">
              <input name="recapEnabled" type="checkbox" defaultChecked={profile.recapEnabled} className="peer sr-only" />
              <span className="relative h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-blue-700 after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
            </span>
          </label>
          <label className="block text-sm font-semibold">Waktu rekap (WIB)<input name="recapTime" type="time" defaultValue={profile.recapTime} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" /></label>
        </section>

        <div className="space-y-4">
          <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><MessageCircle size={20} /></span>
              <div>
                <h2 className="font-bold">WhatsApp Dyna</h2>
                <p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">Masukkan nomor WhatsApp yang akan kamu gunakan untuk mengirim pesan ke bot Dyna. Hanya nomor ini yang bisa membaca atau mengubah data TaQue lewat WhatsApp.</p>
                <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${profile.phoneWa ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>
                  {profile.phoneWa ? "Nomor tersimpan" : "Belum diatur"}
                </span>
              </div>
            </div>
            <label className="block text-sm font-semibold">Nomor WhatsApp pemilik
              <input name="phoneWa" type="tel" inputMode="tel" autoComplete="tel" defaultValue={profile.phoneWa || ""} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" placeholder="6281234567890 atau 081234567890" />
            </label>
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Nomor ini harus sama dengan akun WhatsApp yang ditautkan ke bot. Bot Dyna juga harus aktif agar bisa menerima perintah.</p>
            <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800 dark:bg-slate-800 dark:text-blue-200" aria-live="polite">
              {profile.phoneWa ? "Nomor ini sudah tersimpan. Pastikan kamu mengirim pesan ke Dyna dari nomor yang sama." : "Belum ada nomor WhatsApp. Tambahkan nomormu, lalu simpan agar Dyna bisa menyapamu dan menerima catatan."}
            </p>
          </section>
        </div>
        <div className="xl:col-span-2">
          <button disabled={busy} className="w-full rounded-xl bg-blue-700 py-3 font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan Profil"}</button>
          {saved && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Profil dan pengaturan WhatsApp sudah tersimpan.</p>}
        </div>
      </form>

      <section className="mt-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
        <h2 className="mb-3 text-lg font-black">Fitur TaQue</h2>
        <div className="divide-y divide-blue-50 dark:divide-slate-800">{links.map(({ href, label, description, icon: Icon }) => <Link key={href} href={href} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1"><span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300"><Icon size={19}/></span><span className="flex-1"><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{description}</span></span><ArrowRight size={17} className="text-slate-400"/></Link>)}</div>
      </section>

      <Link href="/welcome" className="mt-4 flex items-center justify-between rounded-2xl border border-blue-100 bg-white p-4 shadow-sm transition hover:bg-blue-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800">
        <span><b className="block text-sm">Website utama</b><span className="text-xs text-slate-500 dark:text-slate-400">Kunjungi halaman utama TaQue</span></span>
        <ArrowRight size={17} className="text-slate-400"/>
      </Link>

      <section className="mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
        <h2 className="text-lg font-black">Preferensi tampilan</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Pilih tema yang nyaman untuk digunakan.</p>
        <div role="group" aria-label="Tema tampilan" className="mt-4 grid grid-cols-3 gap-2">
          {[
            { value: "light", label: "Terang", icon: Sun },
            { value: "dark", label: "Gelap", icon: Moon },
            { value: "system", label: "Sistem", icon: Monitor },
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
              className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
                theme === value
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-300"
                  : "border-blue-100 text-slate-600 hover:bg-blue-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
        <h2 className="text-lg font-black">Akun & keamanan</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">TaQue hanya bisa dibuka oleh akun Google pemilik yang diizinkan.</p>
        <div className="mt-4 rounded-xl bg-blue-50 p-4 dark:bg-slate-800">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">Akun Google aktif</p>
          <p className="mt-1 break-all text-sm font-semibold">{sessionLoading ? "Memeriksa akun..." : accountEmail || "Email belum tersedia"}</p>
        </div>
        {sessionError && <p role="alert" className="mt-3 text-sm text-red-600">{sessionError}</p>}
        <AccountSecuritySettings email={profile.email} hasPassword={profile.hasPassword} />
        <AccountDeletionSettings email={profile.email || accountEmail || ""} hasPassword={profile.hasPassword} />
        <div className="mt-2">
          <SignOutButton />
        </div>
      </section>

      <section className="mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
        <h2 className="text-lg font-black">Data & laporan</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Simpan salinan ringkasan keuangan bulananmu.</p>
        <a href="/api/reports/pdf?period=month" className="mt-4 flex items-center gap-3 rounded-xl border border-blue-100 p-3 text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-50 dark:bg-slate-800"><Download size={19}/></span>
          <span className="flex-1"><b className="block text-sm">Unduh laporan PDF</b><span className="text-xs text-slate-500 dark:text-slate-400">Transaksi bulan ini</span></span>
          <ArrowRight size={17} className="text-slate-400"/>
        </a>
        <FinanceResetSettings />
      </section>

      <section className="mt-4 space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
        <details className="rounded-xl p-3"><summary className="flex cursor-pointer list-none items-center gap-3 text-sm font-semibold"><CircleHelp size={18} className="text-blue-600"/> Bantuan & informasi<ArrowRight size={16} className="ml-auto"/></summary><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">Gunakan Dompet untuk mencatat pemasukan/pengeluaran, Budget untuk membatasi pengeluaran, serta Target untuk merencanakan tabungan. Data tersimpan pada database lokal TaQue.</p></details>
        <p className="px-3 pb-1 text-xs text-slate-400">TaQue · Pengelola keuangan pribadi</p>
      </section>
    </main>
  );
}
