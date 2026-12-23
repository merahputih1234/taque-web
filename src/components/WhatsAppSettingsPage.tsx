"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bot, Check, Megaphone, MessageCircle, RefreshCw, Save } from "lucide-react";
import { Alert, Card, CardHeader, Field, Page, PageHeader, Skeleton, Switch, buttonClass, fieldClass } from "@/components/ui";

type Settings = {
  dailyRecapsEnabled: boolean;
  channelDailyRecapEnabled: boolean;
  dailyRecapPhone: string;
  channelUrl: string;
  welcomeEnabled: boolean;
  creditRemindersEnabled: boolean;
  recurringRemindersEnabled: boolean;
  weeklyRecapEnabled: boolean;
  targetRemindersEnabled: boolean;
  targetDailyRecapEnabled: boolean;
  targetDailyRecapTime: string;
  monthEndRecapEnabled: boolean;
  channelPromotionsEnabled: boolean;
  channelPromotionTime: string;
  announcementsEnabled: boolean;
  recordNudgeEnabled: boolean;
  recordNudgeTimes: string;
};

type AccountOption = {
  name: string;
  phoneWa: string;
};

type SettingsResponse = {
  settings: Settings;
  botSync?: { ok: boolean; message?: string };
};

type BotConnectionStatus = "checking" | "connected" | "disconnected" | "error";

const BOT_CONNECTION_STATUS_PRESENTATION: Record<
  BotConnectionStatus,
  { label: string; description: string; dotClassName: string }
> = {
  checking: {
    label: "Memeriksa status",
    description: "Sedang memeriksa koneksi bot WhatsApp.",
    dotClassName: "bg-slate-400",
  },
  connected: {
    label: "Aktif",
    description: "Bot terhubung ke WhatsApp.",
    dotClassName: "bg-teal-500",
  },
  disconnected: {
    label: "Tidak aktif",
    description: "Bot belum terhubung ke WhatsApp.",
    dotClassName: "bg-red-600",
  },
  error: {
    label: "Error",
    description: "Status bot tidak dapat diperiksa. Coba periksa ulang.",
    dotClassName: "bg-amber-500 motion-safe:animate-pulse",
  },
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = await response.text();
  let result: (T & { error?: string }) | null = null;

  if (body.trim()) {
    try {
      result = JSON.parse(body) as T & { error?: string };
    } catch {
      if (response.ok) {
        throw new Error("Server mengembalikan respons yang tidak dapat dibaca. Coba lagi.");
      }
    }
  }

  if (!response.ok) {
    throw new Error(result?.error || `Permintaan gagal (HTTP ${response.status}). Coba lagi.`);
  }
  if (!result) {
    throw new Error("Server mengembalikan respons kosong. Coba lagi.");
  }
  return result;
}

export default function WhatsAppSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [warning, setWarning] = useState("");
  const [botStatus, setBotStatus] = useState<BotConnectionStatus>("checking");
  const [botStatusRefreshing, setBotStatusRefreshing] = useState(false);
  const [botStatusRefresh, setBotStatusRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    requestJson<{ settings: Settings; accounts: AccountOption[] }>("/api/admin/whatsapp-settings")
      .then((result) => {
        if (!active) return;
        setSettings(result.settings);
        setAccounts(result.accounts);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Pengaturan WhatsApp belum bisa dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const checkBotStatus = async () => {
      const currentController = new AbortController();
      controller = currentController;

      try {
        const response = await fetch("/api/admin/whatsapp-settings/status", {
          cache: "no-store",
          signal: currentController.signal,
        });
        const result = await response.json() as { status?: unknown } | null;

        if (
          !response.ok ||
          (result?.status !== "connected" && result?.status !== "disconnected")
        ) {
          throw new Error("Unable to read WhatsApp bot status.");
        }

        if (active) {
          setBotStatus(result.status);
        }
      } catch {
        if (active && !currentController.signal.aborted) {
          setBotStatus("error");
        }
      } finally {
        if (active) {
          setBotStatusRefreshing(false);
          timer = setTimeout(() => void checkBotStatus(), 15_000);
        }
      }
    };

    void checkBotStatus();

    return () => {
      active = false;
      controller?.abort();
      if (timer !== null) clearTimeout(timer);
    };
  }, [botStatusRefresh]);

  function updateSetting<Key extends keyof Settings>(key: Key, value: Settings[Key]) {
    setSettings((current) => current ? { ...current, [key]: value } : current);
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError("");
    setNotice("");
    setWarning("");
    try {
      const result = await requestJson<SettingsResponse>("/api/admin/whatsapp-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      setSettings(result.settings);
      if (result.botSync && !result.botSync.ok) {
        setWarning(result.botSync.message || "Pengaturan tersimpan, tetapi belum tersinkron ke bot.");
      } else {
        setNotice("Semua pengaturan WhatsApp berhasil disimpan dan disinkronkan.");
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Pengaturan belum tersimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const status = BOT_CONNECTION_STATUS_PRESENTATION[botStatus];

  return (
    <Page>
      <PageHeader
        back={<Link href="/admin" className="inline-flex items-center gap-1 font-bold text-blue-800 hover:underline dark:text-blue-200"><ArrowLeft size={14}/>Panel admin</Link>}
        eyebrow="Admin"
        title="Pengaturan WhatsApp"
        description="Kelola salam, pengingat, rekap, dan kiriman WhatsApp Channel. Perubahan jadwal bot berlaku pada siklus berikutnya."
      />

      <section
        role="status"
        aria-atomic="true"
        aria-live="polite"
        aria-label="Status bot WhatsApp"
        className="ui-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-slate-50 dark:bg-white/5">
            <span aria-hidden="true" className={`size-3 rounded-full ${status.dotClassName}`}/>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold">Bot WhatsApp: {status.label}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{status.description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">Diperbarui otomatis tiap 15 detik</p>
          <button
            type="button"
            disabled={botStatus === "checking" || botStatusRefreshing}
            onClick={() => {
              setBotStatusRefreshing(true);
              setBotStatusRefresh((current) => current + 1);
            }}
            className={buttonClass("secondary", "sm")}
          >
            <RefreshCw aria-hidden="true" size={14} className={botStatusRefreshing ? "animate-spin" : ""}/>
            {botStatusRefreshing ? "Memeriksa..." : "Periksa ulang"}
          </button>
        </div>
      </section>

      {error && <Alert tone="error" className="mt-5">{error}</Alert>}
      {warning && <Alert tone="warning" className="mt-5">{warning}</Alert>}

      {loading ? (
        <div className="mt-5 space-y-4"><Skeleton className="h-72"/><Skeleton className="h-56"/></div>
      ) : settings ? (
        <form onSubmit={(event) => void saveSettings(event)} className="mt-5 space-y-5">
          <Card aria-labelledby="automation-heading">
            <CardHeader
              id="automation-heading"
              icon={Bot}
              title="Pesan otomatis"
              description="Sakelar admin adalah kendali utama. Jadwal dan pilihan rekap tiap pengguna tetap mengikuti pengaturan di Profil mereka."
            />
            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
              <Switch checked={settings.welcomeEnabled} onChange={(value) => updateSetting("welcomeEnabled", value)} label="Salam pengguna baru" description="Dikirim setelah onboarding selesai dan nomor WhatsApp ditautkan."/>
              <Switch checked={settings.dailyRecapsEnabled} onChange={(value) => updateSetting("dailyRecapsEnabled", value)} label="Rekap harian personal" description="Sesuai jadwal tiap pengguna. Juga menjadi jeda global untuk rekap Channel."/>
              <Switch checked={settings.weeklyRecapEnabled} onChange={(value) => updateSetting("weeklyRecapEnabled", value)} label="Rekap mingguan personal" description="Untuk pengguna yang mengaktifkan rekap dan punya nomor WhatsApp."/>
              <Switch checked={settings.creditRemindersEnabled} onChange={(value) => updateSetting("creditRemindersEnabled", value)} label="Pengingat utang/piutang" description="Tagihan yang mendekati atau melewati tenggat."/>
              <Switch checked={settings.recurringRemindersEnabled} onChange={(value) => updateSetting("recurringRemindersEnabled", value)} label="Pengingat tagihan rutin" description="Sesuai tanggal tagihan rutin yang dipilih pengguna."/>
              <Switch checked={settings.targetRemindersEnabled} onChange={(value) => updateSetting("targetRemindersEnabled", value)} label="Pengingat target terlambat" description="Dyna mengingatkan target yang melewati tenggat."/>
              <Switch checked={settings.monthEndRecapEnabled} onChange={(value) => updateSetting("monthEndRecapEnabled", value)} label="Rekap target akhir bulan" description="Evaluasi pribadi setelah pukul 20.00 WIB."/>
              <div className="space-y-3">
                <Switch checked={settings.targetDailyRecapEnabled} onChange={(value) => updateSetting("targetDailyRecapEnabled", value)} label="Evaluasi target harian" description="Satu kali sehari pada waktu yang dipilih."/>
                {settings.targetDailyRecapEnabled && (
                  <Field label="Waktu evaluasi target (WIB)">
                    <input type="time" value={settings.targetDailyRecapTime} onChange={(event) => updateSetting("targetDailyRecapTime", event.target.value)} required className={fieldClass}/>
                  </Field>
                )}
              </div>
              <div className="space-y-3 md:col-span-2">
                <Switch checked={settings.recordNudgeEnabled} onChange={(value) => updateSetting("recordNudgeEnabled", value)} label="Pengingat wajib mencatat" description="Dikirim berulang ke pengguna yang belum mencatat hari ini, makin tegas di tiap jam. Berhenti setelah mereka mencatat atau membalas nihil. Mengikuti sakelar pengingat di Profil."/>
                {settings.recordNudgeEnabled && (
                  <Field label="Jam pengingat (WIB)" hint="Pisahkan dengan koma, paling banyak 6 jam. Contoh: 10:00, 13:00, 16:00, 19:00, 21:30">
                    <input value={settings.recordNudgeTimes} onChange={(event) => updateSetting("recordNudgeTimes", event.target.value)} required maxLength={64} inputMode="numeric" className={fieldClass}/>
                  </Field>
                )}
              </div>
            </div>
          </Card>

          <Card aria-labelledby="channel-heading">
            <CardHeader
              id="channel-heading"
              icon={MessageCircle}
              title="WhatsApp Channel"
              description="Bot harus menjadi admin atau pemilik Channel. Promosi dan rekap memakai tautan yang sama."
            />
            <Field label="Tautan WhatsApp Channel">
              <input
                type="url"
                value={settings.channelUrl}
                onChange={(event) => updateSetting("channelUrl", event.target.value)}
                required={settings.channelDailyRecapEnabled || settings.channelPromotionsEnabled}
                maxLength={512}
                placeholder="https://whatsapp.com/channel/..."
                className={fieldClass}
              />
            </Field>
            <div className="mt-4 grid grid-cols-1 items-start gap-3 md:grid-cols-2">
              <div className="space-y-3">
                <Switch checked={settings.channelDailyRecapEnabled} onChange={(value) => updateSetting("channelDailyRecapEnabled", value)} label="Rekap keuangan harian ke Channel" description="Mengikuti jadwal rekap akun yang dipilih. Menyimpan tidak langsung mengirim."/>
                {settings.channelDailyRecapEnabled && (
                  <Field label="Akun TaQue untuk rekap" hint="Akun harus aktif, selesai onboarding, dan mengaktifkan rekap harian.">
                    <select value={settings.dailyRecapPhone} onChange={(event) => updateSetting("dailyRecapPhone", event.target.value)} required className={fieldClass}>
                      <option value="">Pilih akun</option>
                      {settings.dailyRecapPhone && !accounts.some((account) => account.phoneWa === settings.dailyRecapPhone) && (
                        <option value={settings.dailyRecapPhone}>Nomor tersimpan — akun tidak tersedia</option>
                      )}
                      {accounts.map((account) => (
                        <option key={account.phoneWa} value={account.phoneWa}>{account.name} · +{account.phoneWa}</option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
              <div className="space-y-3">
                <Switch checked={settings.channelPromotionsEnabled} onChange={(value) => updateSetting("channelPromotionsEnabled", value)} label="Promosi harian TaQue ke Channel" description="Satu kiriman promosi per hari."/>
                {settings.channelPromotionsEnabled && (
                  <Field label="Waktu promosi (WIB)">
                    <input type="time" value={settings.channelPromotionTime} onChange={(event) => updateSetting("channelPromotionTime", event.target.value)} required className={fieldClass}/>
                  </Field>
                )}
              </div>
            </div>
            <Alert tone="info" className="mt-4">Rekap Channel hanya memuat total pemasukan dan pengeluaran akun terpilih. Nama, nomor WhatsApp, dan saldo tidak dipublikasikan.</Alert>
          </Card>

          <Card aria-labelledby="announcement-heading">
            <CardHeader
              id="announcement-heading"
              icon={Megaphone}
              title="Pengumuman manual"
              description="Admin mengirim pesan pilihan ke akun yang memenuhi syarat, dengan konfirmasi sebelum dikirim."
              action={<Link href="/admin#whatsapp-announcement" className={buttonClass("secondary", "sm")}>Buka formulir<ArrowRight size={14}/></Link>}
            />
            <Switch checked={settings.announcementsEnabled} onChange={(value) => updateSetting("announcementsEnabled", value)} label="Izinkan pengumuman WhatsApp" description="Jika dimatikan, formulir pengumuman admin tidak bisa mengirim pesan."/>
          </Card>

          <div className="ui-card sticky bottom-[calc(var(--mobile-navigation-height)+0.75rem)] z-10 flex flex-wrap items-center justify-between gap-3 p-3 pl-5 md:bottom-4">
            <p role="status" className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              {notice ? <><Check size={16} className="text-teal-600"/>{notice}</> : "Menonaktifkan fitur di sini menjadi jeda global tanpa mengubah pilihan pengguna."}
            </p>
            <button disabled={saving} className={buttonClass("primary")}><Save size={17}/>{saving ? "Menyimpan..." : "Simpan pengaturan"}</button>
          </div>
        </form>
      ) : null}
    </Page>
  );
}
