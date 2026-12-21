"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Database, MemoryStick, MessageSquareText, ReceiptText, Settings2, ShieldAlert, Users } from "lucide-react";
import { formatAppDate } from "@/lib/datetime";

type Overview = {
  accountCount: number;
  frozenAccountCount: number;
  newAccountsLast30Days: number;
  transactionsLast30Days: number;
  dbLatencyMs: number;
  serverUptimeSeconds: number;
  heapUsedMb: number;
};

type AdminUser = {
  id: string;
  email: string | null;
  googleEmail: string | null;
  isPrimaryAdmin: boolean;
  name: string;
  jobTitle: string | null;
  phoneWa: string | null;
  isFrozen: boolean;
  frozenAt: string | null;
  onboardingCompleted: boolean;
  createdAt: string;
};

type SiteContent = {
  dashboardTitle: string;
  dashboardSubtitle: string;
  announcementTitle: string;
  announcementBody: string;
  announcementEnabled: boolean;
};

type WhatsAppDeliveryResult = {
  userId: string;
  name: string;
  status: "sent" | "failed" | "skipped";
  reason?: string;
};

type SiteFeedback = {
  id: string;
  category: "MASUKAN" | "SARAN";
  message: string;
  createdAt: string;
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "Tindakan ini belum berhasil. Coba lagi.");
  return result;
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}j ${minutes}m`;
}

export default function AdminPanel() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [content, setContent] = useState<SiteContent | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [feedback, setFeedback] = useState<SiteFeedback[]>([]);
  const [feedbackTotal, setFeedbackTotal] = useState(0);
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [feedbackRefresh, setFeedbackRefresh] = useState(0);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<Set<string>>(new Set());
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [contentBusy, setContentBusy] = useState(false);
  const [whatsappBusy, setWhatsappBusy] = useState(false);
  const [selectingAllRecipients, setSelectingAllRecipients] = useState(false);
  const [error, setError] = useState("");
  const [contentMessage, setContentMessage] = useState("");
  const [whatsappError, setWhatsappError] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [whatsappNotice, setWhatsappNotice] = useState("");
  const [whatsappFailures, setWhatsappFailures] = useState<WhatsAppDeliveryResult[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      requestJson<Overview>("/api/admin/overview"),
      requestJson<{ content: SiteContent }>("/api/admin/site-content"),
    ])
      .then(([nextOverview, result]) => {
        if (!active) return;
        setOverview(nextOverview);
        setContent(result.content);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Data panel admin belum bisa dimuat.");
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
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set("q", query);
    requestJson<{ users: AdminUser[]; total: number }>(`/api/admin/users?${params}`)
      .then((result) => {
        if (!active) return;
        setUsers(result.users);
        setTotalUsers(result.total);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Daftar akun belum bisa dimuat.");
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, query]);

  useEffect(() => {
    let active = true;
    requestJson<{ feedback: SiteFeedback[]; total: number }>(`/api/admin/feedback?page=${feedbackPage}`)
      .then((result) => {
        if (!active) return;
        setFeedback(result.feedback);
        setFeedbackTotal(result.total);
        setFeedbackError("");
      })
      .catch((loadError: unknown) => {
        if (active) setFeedbackError(loadError instanceof Error ? loadError.message : "Masukan belum bisa dimuat.");
      })
      .finally(() => {
        if (active) setFeedbackLoading(false);
      });

    return () => {
      active = false;
    };
  }, [feedbackPage, feedbackRefresh]);

  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content) return;
    setContentBusy(true);
    setContentMessage("");
    setError("");
    try {
      const result = await requestJson<{ content: SiteContent }>("/api/admin/site-content", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      setContent(result.content);
      setContentMessage("Pengumuman situs sudah disimpan.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Konten situs belum tersimpan. Coba lagi.");
    } finally {
      setContentBusy(false);
    }
  }

  async function saveUser(updatedUser: AdminUser, password: string) {
    const result = await requestJson<{ user: AdminUser }>(`/api/admin/users/${encodeURIComponent(updatedUser.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(updatedUser.email ? { email: updatedUser.email } : {}),
        name: updatedUser.name,
        jobTitle: updatedUser.jobTitle || "",
        phoneWa: updatedUser.phoneWa || "",
        isFrozen: updatedUser.isFrozen,
        ...(password ? { password } : {}),
      }),
    });
    setUsers((current) => current.map((user) => user.id === result.user.id ? result.user : user));
    setNotice(`Perubahan akun ${result.user.email || result.user.googleEmail || result.user.name} sudah disimpan.`);
  }

  function toggleRecipient(userId: string, selected: boolean) {
    if (selected && !selectedRecipientIds.has(userId) && selectedRecipientIds.size >= 100) {
      setWhatsappError("Maksimal 100 penerima untuk satu kali pengiriman.");
      return;
    }
    setSelectedRecipientIds((current) => {
      const next = new Set(current);
      if (selected) {
        next.add(userId);
      } else {
        next.delete(userId);
      }
      return next;
    });
    setWhatsappError("");
    setWhatsappNotice("");
    setWhatsappFailures([]);
  }

  async function selectAllWhatsAppRecipients() {
    setSelectingAllRecipients(true);
    setWhatsappError("");
    setWhatsappNotice("");
    setWhatsappFailures([]);
    try {
      const result = await requestJson<{ recipientIds: string[]; total: number }>("/api/admin/users?recipientIds=whatsapp");
      if (result.total > 100) {
        setWhatsappError(
          `Ada ${result.total} akun yang bisa menerima pesan, tetapi satu kali pengiriman dibatasi 100 akun. Gunakan pencarian untuk memilih sebagian.`,
        );
        return;
      }
      setSelectedRecipientIds(new Set(result.recipientIds));
      setWhatsappNotice(`${result.total} akun yang bisa menerima pesan sudah dipilih.`);
    } catch (selectError) {
      setWhatsappError(selectError instanceof Error ? selectError.message : "Daftar penerima belum bisa dipilih. Coba lagi.");
    } finally {
      setSelectingAllRecipients(false);
    }
  }

  async function sendWhatsAppAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const recipientIds = [...selectedRecipientIds];
    if (!recipientIds.length) {
      setWhatsappError("Pilih setidaknya satu penerima dari daftar akun yang memiliki WhatsApp tertaut.");
      return;
    }
    if (!window.confirm(`Kirim pengumuman WhatsApp ke ${recipientIds.length} akun terpilih? Pesan akan langsung dikirim dan tidak dapat ditarik kembali.`)) {
      return;
    }

    setWhatsappBusy(true);
    setWhatsappError("");
    setWhatsappNotice("");
    try {
      const response = await fetch("/api/admin/whatsapp-announcement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: whatsappMessage, recipientIds }),
      });
      const result = await response.json() as {
        error?: string;
        sentCount?: number;
        failedCount?: number;
        results?: WhatsAppDeliveryResult[];
      };
      if (!response.ok) throw new Error(result.error || "Pengumuman WhatsApp gagal dikirim.");

      const deliveryResults = result.results || [];
      const failedIds = deliveryResults
        .filter((item) => item.status !== "sent")
        .map((item) => item.userId);
      setWhatsappFailures(deliveryResults.filter((item) => item.status !== "sent"));
      setSelectedRecipientIds(new Set(failedIds));
      setWhatsappNotice(
        `Pengiriman selesai: ${result.sentCount || 0} terkirim, ${result.failedCount || 0} gagal.`
        + (failedIds.length ? " Penerima yang gagal tetap dipilih agar bisa dicoba lagi." : ""),
      );
    } catch (sendError) {
      setWhatsappError(sendError instanceof Error ? sendError.message : "Pengumuman WhatsApp gagal dikirim.");
    } finally {
      setWhatsappBusy(false);
    }
  }

  const pageCount = Math.max(1, Math.ceil(totalUsers / 20));
  const feedbackPageCount = Math.max(1, Math.ceil(feedbackTotal / 20));

  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-6 px-4 py-6 pb-24 sm:px-7 md:px-10">
      <header className="glass-panel glass-tint-midnight rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 p-6 text-white shadow-lg sm:p-8">
        <p className="text-xs font-extrabold uppercase tracking-[.2em] text-blue-200">TaQue · Admin</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Panel admin</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Cek layanan, atur akun, dan kirim kabar lewat situs atau WhatsApp.</p>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}

      <Link
        href="/admin/whatsapp"
        className="group flex items-center justify-between gap-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/40 sm:p-6"
      >
        <span className="flex min-w-0 items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Settings2 size={22} />
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-black">Pengaturan WhatsApp</span>
            <span className="mt-1 block text-sm leading-5 text-slate-500 dark:text-slate-400">Kelola salam, pengingat, rekap, pengumuman, dan fitur Channel.</span>
          </span>
        </span>
        <ArrowRight size={20} className="shrink-0 text-emerald-700 transition-transform group-hover:translate-x-1 dark:text-emerald-300" />
      </Link>

      <section aria-labelledby="health-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="health-heading" className="text-xl font-black">Ringkasan server</h2>
          {loading && <span className="text-sm text-slate-500">Sedang memeriksa...</span>}
        </div>
        {overview && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Metric icon={Users} label="Total akun" value={overview.accountCount.toLocaleString("id-ID")} />
            <Metric icon={ShieldAlert} label="Akun dibekukan" value={overview.frozenAccountCount.toLocaleString("id-ID")} />
            <Metric icon={Activity} label="Akun baru · 30 hari" value={overview.newAccountsLast30Days.toLocaleString("id-ID")} />
            <Metric icon={ReceiptText} label="Transaksi · 30 hari" value={overview.transactionsLast30Days.toLocaleString("id-ID")} />
            <Metric icon={Database} label="Respons database" value={`${overview.dbLatencyMs} ms`} />
            <Metric icon={MemoryStick} label="Uptime / heap server" value={`${formatDuration(overview.serverUptimeSeconds)} · ${overview.heapUsedMb} MB`} />
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Waktu aktif dan penggunaan memori menunjukkan server yang sedang membuka halaman ini.</p>
      </section>

      <section id="whatsapp-announcement" className="scroll-mt-24 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800 sm:p-6">
        <div>
          <h2 className="text-xl font-black">Konten situs</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Atur sapaan di dashboard dan kabar yang tampil untuk pengguna.</p>
        </div>
        {content ? (
          <form onSubmit={(event) => void saveContent(event)} className="mt-4 space-y-4">
            <label className="block text-sm font-semibold">
              Judul dashboard
              <input value={content.dashboardTitle} onChange={(event) => setContent({ ...content, dashboardTitle: event.target.value })} maxLength={100} required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
            </label>
            <label className="block text-sm font-semibold">
              Deskripsi dashboard
              <input value={content.dashboardSubtitle} onChange={(event) => setContent({ ...content, dashboardSubtitle: event.target.value })} maxLength={200} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
            </label>
            <label className="block text-sm font-semibold">
              Judul pengumuman
              <input value={content.announcementTitle} onChange={(event) => setContent({ ...content, announcementTitle: event.target.value })} maxLength={80} required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
            </label>
            <label className="block text-sm font-semibold">
              Isi pengumuman
              <textarea value={content.announcementBody} onChange={(event) => setContent({ ...content, announcementBody: event.target.value })} maxLength={2000} rows={4} className="mt-1 w-full resize-y rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" placeholder="Tulis kabar yang ingin kamu sampaikan." />
            </label>
            <label className="flex items-center gap-3 text-sm font-semibold">
              <input type="checkbox" checked={content.announcementEnabled} onChange={(event) => setContent({ ...content, announcementEnabled: event.target.checked })} className="size-4 accent-blue-700" />
              Tampilkan pengumuman kepada pengguna
            </label>
            {contentMessage && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{contentMessage}</p>}
            <button disabled={contentBusy} className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{contentBusy ? "Menyimpan..." : "Simpan perubahan"}</button>
          </form>
        ) : loading ? <p className="mt-4 text-sm text-slate-500">Sedang memuat...</p> : null}
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800 sm:p-6">
        <div>
          <h2 className="text-xl font-black">Pengumuman WhatsApp</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Pilih akun yang nomornya terhubung ke WhatsApp. Akun yang dibekukan atau belum menyelesaikan pengaturan awal tidak bisa menerima pesan. Maksimal 100 penerima sekali kirim.
          </p>
        </div>
        <form onSubmit={(event) => void sendWhatsAppAnnouncement(event)} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold">
            Isi pesan
            <textarea
              value={whatsappMessage}
              onChange={(event) => setWhatsappMessage(event.target.value)}
              maxLength={1000}
              rows={5}
              required
              className="mt-1 w-full resize-y rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950"
              placeholder="Tulis pesan yang ingin kamu kirim..."
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Penerima terpilih: {selectedRecipientIds.size}/100
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!selectedRecipientIds.size || whatsappBusy}
                onClick={() => {
                  setSelectedRecipientIds(new Set());
                  setWhatsappError("");
                  setWhatsappNotice("");
                  setWhatsappFailures([]);
                }}
                className="rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-bold text-blue-800 disabled:opacity-50 dark:border-slate-700 dark:text-blue-200"
              >
                Hapus pilihan
              </button>
              <button
                disabled={whatsappBusy || !whatsappMessage.trim() || !selectedRecipientIds.size}
                className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {whatsappBusy ? "Mengirim..." : `Kirim ke ${selectedRecipientIds.size} akun`}
              </button>
            </div>
          </div>
          {whatsappError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{whatsappError}</p>}
          {whatsappNotice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{whatsappNotice}</p>}
          {whatsappFailures.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
              {whatsappFailures.map((item) => (
                <li key={item.userId}>
                  {item.name}: {item.reason === "number_not_registered"
                    ? "nomor tidak ditemukan di WhatsApp."
                    : item.reason === "address_unavailable"
                      ? "alamat WhatsApp tidak berhasil ditemukan."
                      : item.reason === "bad-request"
                        ? "WhatsApp menolak alamat atau pesan (bad-request)."
                        : item.reason === "timeout"
                          ? "koneksi WhatsApp timeout; coba lagi setelah bot stabil."
                          : "pesan gagal dikirim; periksa koneksi bot."}
                </li>
              ))}
            </ul>
          )}
        </form>
      </section>

      <section aria-labelledby="feedback-heading" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="feedback-heading" className="flex items-center gap-2 text-xl font-black"><MessageSquareText size={20} />Masukan & saran pengunjung</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{feedbackTotal.toLocaleString("id-ID")} kiriman · hanya dapat dilihat admin</p>
          </div>
          <button
            type="button"
            disabled={feedbackLoading}
            onClick={() => {
              setFeedbackLoading(true);
              setFeedbackRefresh((current) => current + 1);
            }}
            className="rounded-xl border border-blue-200 px-4 py-2 text-sm font-bold text-blue-800 disabled:opacity-50 dark:border-slate-700 dark:text-blue-200"
          >
            {feedbackLoading ? "Memuat..." : "Muat ulang"}
          </button>
        </div>
        {feedbackError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{feedbackError}</p>}
        {feedbackLoading && feedback.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-950">Memuat masukan...</p>
        ) : feedback.length ? (
          <div className="space-y-3">
            {feedback.map((item) => (
              <article key={item.id} className="rounded-xl border border-blue-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${item.category === "SARAN" ? "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200" : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"}`}>
                    {item.category === "SARAN" ? "Saran" : "Masukan / kendala"}
                  </span>
                  <time className="text-xs text-slate-500 dark:text-slate-400" dateTime={item.createdAt}>
                    {formatAppDate(item.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800 dark:text-slate-200">{item.message}</p>
              </article>
            ))}
            {feedbackPageCount > 1 && (
              <div className="flex items-center justify-between rounded-xl bg-white px-2 py-2 text-sm dark:bg-slate-900">
                <button type="button" disabled={feedbackPage <= 1 || feedbackLoading} onClick={() => { setFeedbackLoading(true); setFeedbackPage((current) => current - 1); }} className="font-bold text-blue-700 disabled:text-slate-400">Sebelumnya</button>
                <span className="text-slate-500">Halaman {feedbackPage} dari {feedbackPageCount}</span>
                <button type="button" disabled={feedbackPage >= feedbackPageCount || feedbackLoading} onClick={() => { setFeedbackLoading(true); setFeedbackPage((current) => current + 1); }} className="font-bold text-blue-700 disabled:text-slate-400">Berikutnya</button>
              </div>
            )}
          </div>
        ) : !feedbackError ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-950">Belum ada masukan atau saran.</p>
        ) : null}
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Akun pengguna</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{totalUsers.toLocaleString("id-ID")} akun · hanya profil dan status akses yang ditampilkan</p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button
              type="button"
              disabled={selectingAllRecipients || whatsappBusy}
              onClick={() => void selectAllWhatsAppRecipients()}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {selectingAllRecipients ? "Memilih..." : "Pilih semua akun"}
            </button>
            <form onSubmit={(event) => {
              event.preventDefault();
              const nextQuery = queryInput.trim();
              if (nextQuery !== query || page !== 1) {
                setUsersLoading(true);
                setPage(1);
                setQuery(nextQuery);
              }
            }} className="flex min-w-0 flex-1 gap-2 sm:flex-none">
              <input value={queryInput} onChange={(event) => setQueryInput(event.target.value)} maxLength={100} placeholder="Cari nama atau email" className="min-w-0 flex-1 rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm dark:bg-slate-900 sm:w-64" />
              <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white dark:bg-blue-700">Cari</button>
            </form>
          </div>
        </div>
        {usersLoading ? <p className="rounded-2xl bg-white p-5 text-sm text-slate-500 dark:bg-slate-900">Sedang mengambil daftar akun…</p> : users.length ? (
          <div className="space-y-3">
            {users.map((user) => (
              <AdminUserCard
                key={user.id}
                user={user}
                onSave={saveUser}
                selectable={Boolean(user.phoneWa?.trim() && user.onboardingCompleted && !user.isFrozen)}
                selected={selectedRecipientIds.has(user.id)}
                onSelect={(selected) => toggleRecipient(user.id, selected)}
              />
            ))}
            <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm dark:bg-slate-900">
              <button type="button" disabled={page <= 1} onClick={() => { setUsersLoading(true); setPage((current) => current - 1); }} className="font-bold text-blue-700 disabled:text-slate-400">Sebelumnya</button>
              <span className="text-slate-500">Halaman {page} dari {pageCount}</span>
              <button type="button" disabled={page >= pageCount} onClick={() => { setUsersLoading(true); setPage((current) => current + 1); }} className="font-bold text-blue-700 disabled:text-slate-400">Berikutnya</button>
            </div>
          </div>
        ) : <p className="rounded-2xl bg-white p-5 text-sm text-slate-500 dark:bg-slate-900">Tidak ada akun yang cocok.</p>}
      </section>
    </main>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-500 dark:text-slate-400"><Icon size={17} className="text-blue-600" />{label}</div>
      <p className="mt-3 text-2xl font-black text-slate-900 dark:text-white">{value}</p>
    </article>
  );
}

function AdminUserCard({
  user,
  onSave,
  selectable,
  selected,
  onSelect,
}: {
  user: AdminUser;
  onSave: (user: AdminUser, password: string) => Promise<void>;
  selectable: boolean;
  selected: boolean;
  onSelect: (selected: boolean) => void;
}) {
  const [email, setEmail] = useState(user.email || "");
  const [name, setName] = useState(user.name);
  const [jobTitle, setJobTitle] = useState(user.jobTitle || "");
  const [phoneWa, setPhoneWa] = useState(user.phoneWa || "");
  const [isFrozen, setIsFrozen] = useState(user.isFrozen);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const displayEmail = user.googleEmail || user.email || "Email belum tersedia";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ ...user, email: email || null, name, jobTitle, phoneWa, isFrozen }, password);
      setPassword("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Perubahan akun belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className={`rounded-2xl bg-white p-4 shadow-sm ring-1 dark:bg-slate-900 ${isFrozen ? "ring-red-200 dark:ring-red-900" : "ring-blue-100 dark:ring-slate-800"}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-all font-bold">{displayEmail}</p>
          <p className="mt-1 text-xs text-slate-500">Terdaftar {formatAppDate(user.createdAt, { dateStyle: "medium" })} · {user.googleEmail ? "Google" : "Email"}</p>
          <label className={`mt-2 inline-flex items-center gap-2 text-xs font-semibold ${selectable ? "text-blue-700 dark:text-blue-300" : "text-slate-400"}`}>
            <input
              type="checkbox"
              checked={selected}
              disabled={!selectable}
              onChange={(event) => onSelect(event.target.checked)}
              className="size-4 accent-blue-700"
            />
            {selectable ? "Pilih untuk pengumuman WhatsApp" : "Tidak memenuhi syarat WhatsApp"}
          </label>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${isFrozen ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>
          {isFrozen ? "Dibekukan" : "Aktif"}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-500">Email akun
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={user.isPrimaryAdmin} maxLength={254} className="mt-1 w-full rounded-xl border border-blue-100 p-2.5 text-sm font-normal text-slate-900 disabled:bg-slate-100 dark:bg-slate-950 dark:text-white dark:disabled:bg-slate-800" />
          {user.isPrimaryAdmin && <span className="mt-1 block font-normal">Email admin utama dikunci.</span>}
        </label>
        <label className="text-xs font-semibold text-slate-500">Nama
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} className="mt-1 w-full rounded-xl border border-blue-100 p-2.5 text-sm font-normal text-slate-900 dark:bg-slate-950 dark:text-white" />
        </label>
        <label className="text-xs font-semibold text-slate-500">Pekerjaan
          <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} maxLength={80} className="mt-1 w-full rounded-xl border border-blue-100 p-2.5 text-sm font-normal text-slate-900 dark:bg-slate-950 dark:text-white" />
        </label>
        <label className="text-xs font-semibold text-slate-500">WhatsApp
          <input value={phoneWa} onChange={(event) => setPhoneWa(event.target.value)} maxLength={32} className="mt-1 w-full rounded-xl border border-blue-100 p-2.5 text-sm font-normal text-slate-900 dark:bg-slate-950 dark:text-white" />
        </label>
        <label className="text-xs font-semibold text-slate-500">Kata sandi baru (opsional)
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={128} autoComplete="new-password" className="mt-1 w-full rounded-xl border border-blue-100 p-2.5 text-sm font-normal text-slate-900 dark:bg-slate-950 dark:text-white" placeholder="Kosongkan jika tidak diubah" />
        </label>
        <label className="text-xs font-semibold text-slate-500">Akses akun
          <select value={isFrozen ? "frozen" : "active"} onChange={(event) => setIsFrozen(event.target.value === "frozen")} className="mt-1 w-full rounded-xl border border-blue-100 bg-white p-2.5 text-sm font-normal text-slate-900 dark:bg-slate-950 dark:text-white">
            <option value="active">Aktif</option>
            <option value="frozen">Bekukan</option>
          </select>
        </label>
      </div>
      {user.googleEmail && user.googleEmail !== user.email && <p className="mt-2 text-xs text-slate-500">Login Google tetap menggunakan {user.googleEmail}.</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">{user.onboardingCompleted ? "Onboarding selesai" : "Onboarding belum selesai"}</p>
        <button disabled={busy} className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${isFrozen ? "bg-red-700" : "bg-blue-700"}`}>
          {busy ? "Menyimpan..." : isFrozen ? "Simpan & bekukan" : "Simpan perubahan"}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </form>
  );
}
