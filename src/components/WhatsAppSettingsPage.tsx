"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Megaphone, MessageCircle, RefreshCw, Save } from "lucide-react";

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
    dotClassName: "bg-emerald-500",
  },
  disconnected: {
    label: "Tidak aktif",
    description: "Bot belum terhubung ke WhatsApp.",
    dotClassName: "bg-red-600",
  },
  error: {
    label: "Error",
    description: "Status bot tidak dapat diperiksa. Coba periksa ulang.",
    dotClassName: "bg-red-600 motion-safe:animate-pulse",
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

function ToggleOption({
  checked,
  title,
  description,
  onChange,
}: {
  checked: boolean;
  title: string;
  description: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-emerald-100 p-4 text-sm dark:border-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 accent-emerald-700"
      />
      <span className="font-semibold">
        {title}
        <span className="mt-1 block text-xs font-normal leading-5 text-slate-500 dark:text-slate-400">{description}</span>
      </span>
    </label>
  );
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

  return (
    <main className="mx-auto min-h-screen max-w-4xl space-y-6 px-4 py-6 pb-24 sm:px-7 md:px-10">
      <header className="rounded-3xl bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-800 p-6 text-white shadow-lg sm:p-8">
        <Link href="/admin" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1.5 text-sm font-bold text-emerald-50 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <ArrowLeft size={16} /> Kembali ke panel admin
        </Link>
        <h1 className="mt-5 text-3xl font-black sm:text-4xl">Pengaturan WhatsApp</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-100">
          Kelola salam, pengingat, rekap, dan kiriman WhatsApp Channel. Perubahan jadwal bot diterapkan pada siklus berikutnya.
        </p>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"><Check size={17} />{notice}</p>}
      {warning && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">{warning}</p>}

      <section
        role="status"
        aria-atomic="true"
        aria-live="polite"
        className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={`size-3 shrink-0 rounded-full ${BOT_CONNECTION_STATUS_PRESENTATION[botStatus].dotClassName}`}
          />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Status bot WhatsApp: {BOT_CONNECTION_STATUS_PRESENTATION[botStatus].label}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {BOT_CONNECTION_STATUS_PRESENTATION[botStatus].description}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pembaruan otomatis setiap 15 detik.
          </p>
          <button
            type="button"
            disabled={botStatus === "checking" || botStatusRefreshing}
            onClick={() => {
              setBotStatusRefreshing(true);
              setBotStatusRefresh((current) => current + 1);
            }}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw
              aria-hidden="true"
              size={16}
              className={botStatusRefreshing ? "animate-spin" : ""}
            />
            {botStatusRefreshing ? "Memeriksa..." : "Periksa ulang"}
          </button>
        </div>
      </section>

      {loading ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-950">Memuat pengaturan WhatsApp...</p>
      ) : settings ? (
        <form onSubmit={(event) => void saveSettings(event)} className="space-y-6">
          <section aria-labelledby="automation-heading" className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-emerald-100 dark:bg-slate-900 dark:ring-slate-800 sm:p-7">
            <div>
              <h2 id="automation-heading" className="text-xl font-black">Pesan otomatis</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                Sakelar admin menjadi kendali utama. Preferensi dan jadwal rekap personal tetap mengikuti pilihan tiap pengguna di onboarding atau Profil.
              </p>
            </div>
            <ToggleOption
              checked={settings.welcomeEnabled}
              onChange={(value) => updateSetting("welcomeEnabled", value)}
              title="Salam pengguna baru"
              description="Kirim salam setelah onboarding selesai dan nomor WhatsApp ditautkan."
            />
            <ToggleOption
              checked={settings.dailyRecapsEnabled}
              onChange={(value) => updateSetting("dailyRecapsEnabled", value)}
              title="Rekap harian personal"
              description="Izinkan rekap harian sesuai waktu dan pilihan tiap pengguna. Sakelar ini juga menjadi jeda global untuk rekap Channel."
            />
            <ToggleOption
              checked={settings.creditRemindersEnabled}
              onChange={(value) => updateSetting("creditRemindersEnabled", value)}
              title="Pengingat utang/piutang"
              description="Izinkan pengingat tagihan yang mendekati atau melewati tenggat untuk akun yang mengaktifkan pengingat."
            />
            <ToggleOption
              checked={settings.recurringRemindersEnabled}
              onChange={(value) => updateSetting("recurringRemindersEnabled", value)}
              title="Pengingat tagihan rutin"
              description="Kirim pengingat pengeluaran rutin sesuai tanggal dan pilihan pengingat pengguna."
            />
            <ToggleOption
              checked={settings.weeklyRecapEnabled}
              onChange={(value) => updateSetting("weeklyRecapEnabled", value)}
              title="Rekap mingguan personal"
              description="Kirim ringkasan mingguan kepada pengguna yang mengaktifkan rekap dan memiliki nomor WhatsApp."
            />
            <ToggleOption
              checked={settings.targetRemindersEnabled}
              onChange={(value) => updateSetting("targetRemindersEnabled", value)}
              title="Pengingat target terlambat"
              description="Dyna mengingatkan pengguna secara pribadi untuk memperbarui target yang melewati tenggat."
            />
            <ToggleOption
              checked={settings.targetDailyRecapEnabled}
              onChange={(value) => updateSetting("targetDailyRecapEnabled", value)}
              title="Evaluasi target harian dari Dyna"
              description="Kirim evaluasi target satu kali sehari pada waktu yang dipilih."
            />
            {settings.targetDailyRecapEnabled && (
              <label className="block text-sm font-semibold">
                Waktu evaluasi target (WIB)
                <input
                  type="time"
                  value={settings.targetDailyRecapTime}
                  onChange={(event) => updateSetting("targetDailyRecapTime", event.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-emerald-100 bg-white p-3 font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            )}
            <ToggleOption
              checked={settings.monthEndRecapEnabled}
              onChange={(value) => updateSetting("monthEndRecapEnabled", value)}
              title="Rekap target akhir bulan"
              description="Kirim evaluasi akhir bulan secara pribadi setelah pukul 20.00 WIB."
            />
          </section>

          <section aria-labelledby="channel-heading" className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-emerald-100 dark:bg-slate-900 dark:ring-slate-800 sm:p-7">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <MessageCircle size={21} />
              </span>
              <div>
                <h2 id="channel-heading" className="text-xl font-black">WhatsApp Channel</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Bot harus menjadi admin atau pemilik Channel. Promosi dan rekap memakai tautan Channel yang sama.
                </p>
              </div>
            </div>

            <ToggleOption
              checked={settings.channelDailyRecapEnabled}
              onChange={(value) => updateSetting("channelDailyRecapEnabled", value)}
              title="Rekap keuangan harian ke Channel"
              description="Mengikuti jadwal rekap akun yang dipilih. Menyimpan pengaturan tidak langsung mengirim pesan."
            />
            {settings.channelDailyRecapEnabled && (
              <label className="block text-sm font-semibold">
                Akun TaQue untuk rekap
                <select
                  value={settings.dailyRecapPhone}
                  onChange={(event) => updateSetting("dailyRecapPhone", event.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-emerald-100 bg-white p-3 font-normal dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Pilih akun</option>
                  {settings.dailyRecapPhone && !accounts.some((account) => account.phoneWa === settings.dailyRecapPhone) && (
                    <option value={settings.dailyRecapPhone}>Nomor tersimpan — akun tidak tersedia</option>
                  )}
                  {accounts.map((account) => (
                    <option key={account.phoneWa} value={account.phoneWa}>{account.name} · +{account.phoneWa}</option>
                  ))}
                </select>
                <span className="mt-1 block text-xs font-normal leading-5 text-slate-500 dark:text-slate-400">
                  Akun harus aktif, sudah menyelesaikan onboarding, dan mengaktifkan rekap harian.
                </span>
              </label>
            )}

            <ToggleOption
              checked={settings.channelPromotionsEnabled}
              onChange={(value) => updateSetting("channelPromotionsEnabled", value)}
              title="Promosi harian TaQue ke Channel"
              description="Jadwalkan satu kiriman promosi per hari. Pastikan bot memiliki izin untuk mengirim ke Channel."
            />
            {settings.channelPromotionsEnabled && (
              <label className="block text-sm font-semibold">
                Waktu promosi (WIB)
                <input
                  type="time"
                  value={settings.channelPromotionTime}
                  onChange={(event) => updateSetting("channelPromotionTime", event.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-emerald-100 bg-white p-3 font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            )}

            <label className="block text-sm font-semibold">
              Tautan WhatsApp Channel
              <input
                type="url"
                value={settings.channelUrl}
                onChange={(event) => updateSetting("channelUrl", event.target.value)}
                required={settings.channelDailyRecapEnabled || settings.channelPromotionsEnabled}
                maxLength={512}
                placeholder="https://whatsapp.com/channel/..."
                className="mt-1 w-full rounded-xl border border-emerald-100 bg-white p-3 font-normal dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <p className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
              Rekap Channel hanya memuat total pemasukan dan pengeluaran akun terpilih. Nama, nomor WhatsApp, dan saldo tidak dipublikasikan.
            </p>
          </section>

          <section aria-labelledby="announcement-heading" className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-emerald-100 dark:bg-slate-900 dark:ring-slate-800 sm:p-7">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                <Megaphone size={21} />
              </span>
              <div>
                <h2 id="announcement-heading" className="text-xl font-black">Pengumuman manual</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Izinkan admin mengirim pesan pilihan ke akun yang memenuhi syarat. Pengiriman dilakukan manual dan memerlukan konfirmasi.
                </p>
              </div>
            </div>
            <ToggleOption
              checked={settings.announcementsEnabled}
              onChange={(value) => updateSetting("announcementsEnabled", value)}
              title="Izinkan pengumuman WhatsApp"
              description="Jika dinonaktifkan, formulir pengumuman admin tidak dapat mengirim pesan."
            />
            <Link
              href="/admin#whatsapp-announcement"
              className="inline-flex items-center rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-bold text-blue-800 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-blue-900 dark:text-blue-200 dark:hover:bg-blue-950"
            >
              Buka formulir pengumuman
            </Link>
          </section>

          <p className="rounded-xl bg-slate-100 p-4 text-sm leading-6 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            Rekap harian personal dan pengingat umum tetap mengikuti pilihan masing-masing pengguna di Profil. Menonaktifkan fitur di sini menjadi jeda global tanpa mengubah pilihan pengguna.
          </p>

          <button
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={17} /> {saving ? "Menyimpan..." : "Simpan semua pengaturan"}
          </button>
        </form>
      ) : null}
    </main>
  );
}
