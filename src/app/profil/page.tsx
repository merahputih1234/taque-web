"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import { ArrowRight, Bell, CalendarDays, Camera, Check, CircleHelp, Download, FileDown, Flame, MessageCircle, Monitor, Moon, Pencil, Save, ShieldCheck, Sun, Trash2, UserRound } from "lucide-react";
import { Alert, Badge, Card, CardHeader, Field, Page, PageHeader, Skeleton, Switch, buttonClass, fieldClass } from "@/components/ui";
import SignOutButton from "@/components/SignOutButton";
import AccountSecuritySettings from "@/components/AccountSecuritySettings";
import AccountDeletionSettings from "@/components/AccountDeletionSettings";
import FinanceResetSettings from "@/components/FinanceResetSettings";
import { getDailyBudgetSummary } from "@/lib/finance-insights";
import { formatRupiah } from "@/lib/format";
import { AmountInput } from "@/components/AmountInput";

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

  if (!profile) {
    return (
      <Page>
        <PageHeader eyebrow="Akun" title="Profil"/>
        {error ? <Alert tone="error">{error}</Alert> : <div className="space-y-4"><Skeleton className="h-36"/><Skeleton className="h-72"/></div>}
      </Page>
    );
  }
  const budgetSummary = getDailyBudgetSummary(
    budgetDraft?.dailyLimit ?? profile.dailyLimit,
    budgetDraft?.monthlyIncome ?? profile.monthlyIncome,
  );

  return (
    <Page>
      <PageHeader eyebrow="Akun" title="Profil & pengaturan" description="Atur data diri, pengingat, WhatsApp Dyna, dan keamanan akun."/>

      <section aria-label="Identitas akun" className="ui-hero flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex min-w-0 items-center gap-4">
          <div className="relative size-20 shrink-0 sm:size-24">
            {photoUrl ? (
              <Image src={photoUrl} alt="Foto profil" width={96} height={96} unoptimized className="size-full rounded-2xl object-cover ring-2 ring-white/40"/>
            ) : (
              <span className="grid size-full place-items-center rounded-2xl bg-white/10 text-white/90 ring-2 ring-white/20"><UserRound size={40} strokeWidth={1.5}/></span>
            )}
            <label htmlFor="profile-photo-input" aria-label="Pilih foto profil" title="Pilih foto profil" className={`absolute -bottom-1.5 -right-1.5 grid size-8 cursor-pointer place-items-center rounded-full bg-amber-500 text-[#2b1600] shadow-md ${photoBusy ? "pointer-events-none opacity-60" : ""}`}>
              <Camera size={15}/>
            </label>
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-black sm:text-2xl">{profile.name}</h2>
            <p className="mt-0.5 truncate text-sm text-white/75">{profile.jobTitle || "Mengatur keuangan pribadi"}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold"><Flame size={13} className="text-amber-400"/>{profile.streakCount} hari beruntun mencatat</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input id="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(event) => void uploadPhoto(event)} className="sr-only"/>
          <label htmlFor="profile-photo-input" className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-bold hover:bg-white/20 ${photoBusy ? "pointer-events-none opacity-60" : ""}`}>
            <Pencil size={15}/>{photoBusy ? "Mengunggah..." : "Ganti foto"}
          </label>
          {photoUrl && (
            <button type="button" onClick={() => void removePhoto()} disabled={photoBusy} className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white/85 hover:bg-white/10 disabled:opacity-60">
              <Trash2 size={15}/>Hapus
            </button>
          )}
        </div>
        {(photoError || photoMessage) && (
          <p role={photoError ? "alert" : "status"} className="rounded-xl bg-white/10 px-3 py-2 text-sm sm:w-full">{photoError || photoMessage}</p>
        )}
      </section>

      {error && <Alert tone="error" className="mt-5">{error}</Alert>}

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <form
          onSubmit={(event) => void save(event)}
          onChange={(event) => {
            setSaved(false);
            const form = new FormData(event.currentTarget);
            setBudgetDraft({
              monthlyIncome: Number(form.get("monthlyIncome") || 0),
              dailyLimit: Number(form.get("dailyLimit") || 0),
            });
          }}
          className="space-y-5 lg:col-span-2"
        >
          <Card>
            <CardHeader title="Data diri & anggaran" icon={UserRound}/>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nama"><input name="name" defaultValue={profile.name} required className={fieldClass}/></Field>
              <Field label="Pekerjaan"><input name="jobTitle" defaultValue={profile.jobTitle || ""} placeholder="Contoh: Karyawan" className={fieldClass}/></Field>
              <Field label="Perkiraan pemasukan per bulan (Rp)" hint="Untuk rekomendasi anggaran; tidak dicatat sebagai transaksi.">
                <AmountInput name="monthlyIncome" defaultValue={profile.monthlyIncome} min={0} placeholder="0" className={fieldClass}/>
              </Field>
              <Field label="Batas pengeluaran harian (Rp)">
                <AmountInput name="dailyLimit" defaultValue={profile.dailyLimit} min={0} placeholder="0" className={fieldClass}/>
              </Field>
            </div>
            {budgetSummary.exceedsIncome && (
              <Alert tone="warning" className="mt-4">
                Batas harianmu setara sekitar {formatRupiah(budgetSummary.estimatedMonthlySpend)} per bulan, lebih besar dari pemasukan {formatRupiah(budgetDraft?.monthlyIncome ?? profile.monthlyIncome)}. Selisihnya sekitar {formatRupiah(budgetSummary.monthlyShortfall)}.
              </Alert>
            )}
          </Card>

          <Card>
            <CardHeader title="Pengingat & rekap" icon={Bell} description="Dikirim lewat WhatsApp Dyna ke nomor di bawah."/>
            <div className="space-y-3">
              <Switch name="reminderEnabled" defaultChecked={profile.reminderEnabled} icon={Bell} label="Pengingat untuk mencatat" description="Dyna mengingatkan kalau kamu belum mencatat hari ini."/>
              <Switch name="recapEnabled" defaultChecked={profile.recapEnabled} icon={CalendarDays} label="Rekap keuangan harian" description="Ringkasan pemasukan dan pengeluaran tiap hari."/>
              <Field label="Waktu rekap (WIB)" className="sm:max-w-xs"><input name="recapTime" type="time" defaultValue={profile.recapTime} className={fieldClass}/></Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="WhatsApp Dyna"
              icon={MessageCircle}
              description="Hanya nomor ini yang bisa membaca atau mengubah data TaQue lewat WhatsApp."
              action={<Badge tone={profile.phoneWa ? "success" : "warning"}>{profile.phoneWa ? "Tersimpan" : "Belum diatur"}</Badge>}
            />
            <Field label="Nomor WhatsApp pemilik" hint="Harus sama dengan nomor yang kamu pakai untuk mengirim pesan ke Dyna.">
              <input name="phoneWa" type="tel" inputMode="tel" autoComplete="tel" defaultValue={profile.phoneWa || ""} placeholder="6281234567890 atau 081234567890" className={fieldClass}/>
            </Field>
          </Card>

          <div className="ui-card sticky bottom-[calc(var(--mobile-navigation-height)+0.75rem)] z-10 flex flex-wrap items-center justify-between gap-3 p-3 pl-5 md:bottom-4">
            <p className="text-sm text-slate-600 dark:text-slate-300" role="status">{saved ? "Perubahan sudah tersimpan." : "Simpan setelah mengubah data di atas."}</p>
            <button disabled={busy} className={buttonClass("primary")}>{saved ? <Check size={17}/> : <Save size={17}/>}{busy ? "Menyimpan..." : "Simpan profil"}</button>
          </div>
        </form>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Tampilan" icon={Monitor} description="Pilih tema yang nyaman."/>
            <div role="group" aria-label="Tema tampilan" className="grid grid-cols-3 gap-2">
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
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition-colors ${
                    theme === value
                      ? "border-blue-700 bg-blue-50 text-blue-900 dark:border-blue-300 dark:bg-white/10 dark:text-white"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                  }`}
                >
                  <Icon size={18}/>{label}
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Data & laporan" icon={Download}/>
            <a href="/api/reports/pdf?period=month" className={buttonClass("secondary", "md", "w-full justify-between")}>
              <span className="flex items-center gap-2"><FileDown size={17}/>Unduh laporan PDF bulan ini</span>
              <ArrowRight size={16} className="text-slate-400"/>
            </a>
          </Card>

          <Card>
            <CardHeader title="Bantuan" icon={CircleHelp}/>
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">Dompet untuk mencatat pemasukan dan pengeluaran, Budget untuk membatasi pengeluaran, Tabungan untuk merencanakan target.</p>
            <Link href="/welcome" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-blue-800 hover:underline dark:text-blue-200">Kunjungi website TaQue<ArrowRight size={15}/></Link>
          </Card>
        </div>
      </div>

      <Card className="mt-5">
        <CardHeader title="Akun & keamanan" icon={ShieldCheck} description="Email login, kata sandi, dan tindakan yang tidak bisa dibatalkan."/>
        <div className="rounded-xl bg-slate-50 p-4 dark:bg-white/5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Masuk sebagai</p>
          <p className="mt-1 break-all text-sm font-bold">{sessionLoading ? "Memeriksa akun..." : accountEmail || "Email belum tersedia"}</p>
        </div>
        {sessionError && <Alert tone="error" className="mt-3">{sessionError}</Alert>}
        <AccountSecuritySettings email={profile.email} hasPassword={profile.hasPassword}/>
        <div className="mt-6 border-t border-slate-100 pt-4 dark:border-white/10">
          <p className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-300">Zona berbahaya</p>
          <FinanceResetSettings/>
          <AccountDeletionSettings email={profile.email || accountEmail || ""} hasPassword={profile.hasPassword}/>
        </div>
        <div className="mt-4 border-t border-slate-100 pt-2 dark:border-white/10">
          <SignOutButton/>
        </div>
      </Card>
    </Page>
  );
}
