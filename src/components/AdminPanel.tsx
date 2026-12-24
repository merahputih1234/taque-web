"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, ChevronUp, Database, Megaphone, MemoryStick, MessageSquareText, Pencil, ReceiptText,
  RefreshCw, Save, Search, Send, Settings2, ShieldAlert, Users,
} from "lucide-react";
import AnnouncementTemplatePicker from "@/components/AnnouncementTemplatePicker";
import WhatsAppAnnouncementLog from "@/components/WhatsAppAnnouncementLog";
import AnnouncementsAdmin from "@/components/AnnouncementsAdmin";
import { formatAppDate } from "@/lib/datetime";
import {
  Alert, Badge, Card, CardHeader, EmptyState, Field, Page, PageHeader, Segmented, Skeleton, StatTile, Switch,
  buttonClass, fieldClass,
} from "@/components/ui";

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

type AdminTab = "overview" | "users" | "pengumuman" | "whatsapp" | "content" | "feedback";
const ADMIN_TABS: ReadonlyArray<{ value: AdminTab; label: string }> = [
  { value: "overview", label: "Ringkasan" },
  { value: "users", label: "Akun" },
  { value: "pengumuman", label: "Pengumuman" },
  { value: "whatsapp", label: "Pengumuman WA" },
  { value: "content", label: "Konten situs" },
  { value: "feedback", label: "Masukan" },
];

const deliveryReasonText: Record<string, string> = {
  number_not_registered: "nomor tidak ditemukan di WhatsApp.",
  address_unavailable: "alamat WhatsApp tidak berhasil ditemukan.",
  "bad-request": "WhatsApp menolak alamat atau pesan (bad-request).",
  timeout: "koneksi WhatsApp timeout; coba lagi setelah bot stabil.",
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
  const [whatsappLogVersion, setWhatsappLogVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<AdminTab>(() => {
    if (typeof window === "undefined") return "overview";
    const hash = window.location.hash.replace("#", "");
    return hash === "whatsapp-announcement" ? "whatsapp" : (ADMIN_TABS.find((item) => item.value === hash)?.value ?? "overview");
  });
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  function changeTab(next: AdminTab) {
    setTab(next);
    window.history.replaceState(null, "", next === "overview" ? window.location.pathname : `#${next === "whatsapp" ? "whatsapp-announcement" : next}`);
  }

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
    if (/\[[^\]]+\]/.test(whatsappMessage) && !window.confirm("Pesan masih berisi teks dalam [kurung siku] dari template. Tetap kirim apa adanya?")) {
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
      setWhatsappLogVersion((version) => version + 1);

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
  const tabOptions = ADMIN_TABS.map((item) => ({
    ...item,
    count: item.value === "users" ? totalUsers : item.value === "feedback" ? feedbackTotal : item.value === "whatsapp" && selectedRecipientIds.size ? selectedRecipientIds.size : undefined,
  }));

  return (
    <Page>
      <PageHeader
        eyebrow="Admin"
        title="Panel admin"
        description="Pantau layanan, kelola akun, dan kirim kabar lewat aplikasi, situs, atau WhatsApp."
        actions={<Link href="/admin/whatsapp" className={buttonClass("secondary")}><Settings2 size={17}/>Pengaturan WhatsApp</Link>}
      />

      <Segmented label="Bagian panel admin" value={tab} onChange={changeTab} options={tabOptions} className="mb-6"/>

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-5">{notice}</Alert>}

      {tab === "overview" && (
        <div className="space-y-5">
          <section aria-labelledby="health-heading">
            <h2 id="health-heading" className="sr-only">Ringkasan server</h2>
            {overview ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                <StatTile icon={Users} label="Total akun" value={overview.accountCount.toLocaleString("id-ID")}/>
                <StatTile icon={Activity} label="Akun baru · 30 hari" value={overview.newAccountsLast30Days.toLocaleString("id-ID")} tone="income"/>
                <StatTile icon={ShieldAlert} label="Akun dibekukan" value={overview.frozenAccountCount.toLocaleString("id-ID")} tone={overview.frozenAccountCount ? "expense" : "default"}/>
                <StatTile icon={ReceiptText} label="Transaksi · 30 hari" value={overview.transactionsLast30Days.toLocaleString("id-ID")}/>
                <StatTile icon={Database} label="Respons database" value={`${overview.dbLatencyMs} ms`} tone="accent"/>
                <StatTile icon={MemoryStick} label="Uptime · heap" value={`${formatDuration(overview.serverUptimeSeconds)} · ${overview.heapUsedMb} MB`}/>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((key) => <Skeleton key={key} className="h-28"/>)}</div>
            ) : null}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Uptime dan memori diukur dari server yang sedang membuka halaman ini.</p>
          </section>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[
              { tab: "users" as const, title: "Kelola akun", text: `${totalUsers.toLocaleString("id-ID")} akun terdaftar`, icon: Users },
              { tab: "pengumuman" as const, title: "Pengumuman aplikasi", text: "Ke tab Notifikasi dan HP pengguna", icon: Megaphone },
              { tab: "whatsapp" as const, title: "Pengumuman WhatsApp", text: "Kirim pesan ke akun terpilih", icon: Send },
              { tab: "feedback" as const, title: "Masukan pengunjung", text: `${feedbackTotal.toLocaleString("id-ID")} kiriman`, icon: MessageSquareText },
            ].map(({ tab: target, title, text, icon: Icon }) => (
              <button key={target} type="button" onClick={() => changeTab(target)} className="ui-card flex items-center gap-3 p-4 text-left transition-colors hover:border-blue-200 sm:p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-white/10 dark:text-blue-200"><Icon size={18}/></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{title}</span><span className="block truncate text-xs text-slate-500 dark:text-slate-400">{text}</span></span>
                <ArrowRight size={17} className="shrink-0 text-slate-400"/>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "users" && (
        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 p-5 dark:border-white/10 sm:p-6">
            <div>
              <h2 className="text-lg font-black">Akun pengguna</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{totalUsers.toLocaleString("id-ID")} akun · centang akun untuk dijadikan penerima pengumuman WhatsApp</p>
            </div>
            <form onSubmit={(event) => {
              event.preventDefault();
              const nextQuery = queryInput.trim();
              if (nextQuery !== query || page !== 1) {
                setUsersLoading(true);
                setPage(1);
                setQuery(nextQuery);
              }
            }} className="flex w-full gap-2 sm:w-auto">
              <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                <span className="sr-only">Cari akun</span>
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input value={queryInput} onChange={(event) => setQueryInput(event.target.value)} maxLength={100} placeholder="Cari nama atau email" className={`${fieldClass} !mt-0 h-11 pl-9`}/>
              </label>
              <button className={buttonClass("primary")}>Cari</button>
            </form>
          </div>
          {usersLoading ? (
            <div className="space-y-2 p-5">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-16"/>)}</div>
          ) : users.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
              {users.map((user) => (
                <AdminUserRow
                  key={user.id}
                  user={user}
                  onSave={saveUser}
                  selectable={Boolean(user.phoneWa?.trim() && user.onboardingCompleted && !user.isFrozen)}
                  selected={selectedRecipientIds.has(user.id)}
                  onSelect={(selected) => toggleRecipient(user.id, selected)}
                  editing={editingUserId === user.id}
                  onToggleEdit={() => setEditingUserId((current) => current === user.id ? null : user.id)}
                />
              ))}
            </ul>
          ) : <div className="p-5"><EmptyState icon={Users} title="Tidak ada akun yang cocok" description="Coba kata kunci lain."/></div>}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm dark:border-white/10 sm:px-6">
            <button type="button" disabled={page <= 1} onClick={() => { setUsersLoading(true); setPage((current) => current - 1); }} className={buttonClass("ghost", "sm")}>Sebelumnya</button>
            <span className="text-slate-500 dark:text-slate-400">Halaman {page} dari {pageCount}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => { setUsersLoading(true); setPage((current) => current + 1); }} className={buttonClass("ghost", "sm")}>Berikutnya</button>
          </div>
        </Card>
      )}

      {tab === "pengumuman" && <AnnouncementsAdmin/>}

      {tab === "whatsapp" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
          <Card as="form" id="whatsapp-announcement" onSubmit={(event: FormEvent<HTMLFormElement>) => void sendWhatsAppAnnouncement(event)} className="lg:col-span-2">
            <CardHeader title="Pengumuman WhatsApp" icon={Send} description="Pesan dikirim langsung oleh Dyna ke akun terpilih dan tidak bisa ditarik kembali."/>
            <AnnouncementTemplatePicker message={whatsappMessage} onUse={setWhatsappMessage} disabled={whatsappBusy}/>
            <Field label="Isi pesan" hint={`${whatsappMessage.length}/1000 karakter. Pesan diawali sapaan “Halo <nama>!”.`}>
              <textarea value={whatsappMessage} onChange={(event) => setWhatsappMessage(event.target.value)} maxLength={1000} rows={7} required placeholder="Tulis pesan yang ingin kamu kirim..." className={`${fieldClass} resize-y`}/>
            </Field>
            {whatsappError && <Alert tone="error" className="mt-4">{whatsappError}</Alert>}
            {whatsappNotice && <Alert tone="success" className="mt-4">{whatsappNotice}</Alert>}
            {whatsappFailures.length > 0 && (
              <Alert tone="warning" title="Gagal terkirim" className="mt-4">
                <ul className="mt-1 space-y-1">
                  {whatsappFailures.map((item) => <li key={item.userId}>{item.name}: {deliveryReasonText[item.reason ?? ""] ?? "pesan gagal dikirim; periksa koneksi bot."}</li>)}
                </ul>
              </Alert>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
              <button disabled={whatsappBusy || !whatsappMessage.trim() || !selectedRecipientIds.size} className={buttonClass("primary")}>
                <Send size={16}/>{whatsappBusy ? "Mengirim..." : `Kirim ke ${selectedRecipientIds.size} akun`}
              </button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Penerima" icon={Users} action={<Badge tone={selectedRecipientIds.size ? "default" : "muted"}>{selectedRecipientIds.size}/100</Badge>}/>
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">Hanya akun aktif yang sudah menautkan WhatsApp dan menyelesaikan onboarding yang bisa dipilih.</p>
            <div className="mt-4 grid gap-2">
              <button type="button" disabled={selectingAllRecipients || whatsappBusy} onClick={() => void selectAllWhatsAppRecipients()} className={buttonClass("soft")}>{selectingAllRecipients ? "Memilih..." : "Pilih semua yang memenuhi syarat"}</button>
              <button type="button" onClick={() => changeTab("users")} className={buttonClass("secondary")}>Pilih manual di tab Akun</button>
              <button
                type="button"
                disabled={!selectedRecipientIds.size || whatsappBusy}
                onClick={() => {
                  setSelectedRecipientIds(new Set());
                  setWhatsappError("");
                  setWhatsappNotice("");
                  setWhatsappFailures([]);
                }}
                className={buttonClass("ghost")}
              >
                Kosongkan pilihan
              </button>
            </div>
            <Link href="/admin/whatsapp" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-blue-800 hover:underline dark:text-blue-200">Cek status bot<ArrowRight size={15}/></Link>
          </Card>

          <WhatsAppAnnouncementLog refreshKey={whatsappLogVersion}/>
        </div>
      )}

      {tab === "content" && (
        <Card>
          <CardHeader title="Konten situs" icon={Megaphone} description="Sapaan di dashboard dan pengumuman yang tampil di atas setiap halaman pengguna."/>
          {content ? (
            <form onSubmit={(event) => void saveContent(event)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Judul dashboard"><input value={content.dashboardTitle} onChange={(event) => setContent({ ...content, dashboardTitle: event.target.value })} maxLength={100} required className={fieldClass}/></Field>
                <Field label="Deskripsi dashboard"><input value={content.dashboardSubtitle} onChange={(event) => setContent({ ...content, dashboardSubtitle: event.target.value })} maxLength={200} className={fieldClass}/></Field>
              </div>
              <div className="border-t border-slate-100 pt-4 dark:border-white/10">
                <Switch checked={content.announcementEnabled} onChange={(checked) => setContent({ ...content, announcementEnabled: checked })} label="Tampilkan pengumuman kepada pengguna" description="Muncul sebagai kartu di bagian atas halaman aplikasi."/>
              </div>
              <Field label="Judul pengumuman"><input value={content.announcementTitle} onChange={(event) => setContent({ ...content, announcementTitle: event.target.value })} maxLength={80} required className={fieldClass}/></Field>
              <Field label="Isi pengumuman"><textarea value={content.announcementBody} onChange={(event) => setContent({ ...content, announcementBody: event.target.value })} maxLength={2000} rows={6} placeholder="Tulis kabar yang ingin kamu sampaikan." className={`${fieldClass} resize-y`}/></Field>
              {contentMessage && <Alert tone="success">{contentMessage}</Alert>}
              <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-white/10">
                <button disabled={contentBusy} className={buttonClass("primary")}><Save size={16}/>{contentBusy ? "Menyimpan..." : "Simpan perubahan"}</button>
              </div>
            </form>
          ) : loading ? <Skeleton className="h-64"/> : null}
        </Card>
      )}

      {tab === "feedback" && (
        <Card>
          <CardHeader
            title="Masukan & saran pengunjung"
            icon={MessageSquareText}
            description={`${feedbackTotal.toLocaleString("id-ID")} kiriman · hanya dapat dilihat admin`}
            action={<button type="button" disabled={feedbackLoading} onClick={() => { setFeedbackLoading(true); setFeedbackRefresh((current) => current + 1); }} className={buttonClass("secondary", "sm")}><RefreshCw size={14} className={feedbackLoading ? "animate-spin" : ""}/>{feedbackLoading ? "Memuat..." : "Muat ulang"}</button>}
          />
          {feedbackError && <Alert tone="error" className="mb-4">{feedbackError}</Alert>}
          {feedbackLoading && feedback.length === 0 ? (
            <div className="space-y-2">{[0, 1].map((key) => <Skeleton key={key} className="h-20"/>)}</div>
          ) : feedback.length ? (
            <ul className="space-y-3">
              {feedback.map((item) => (
                <li key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={item.category === "SARAN" ? "default" : "warning"}>{item.category === "SARAN" ? "Saran" : "Masukan / kendala"}</Badge>
                    <time className="text-xs text-slate-500 dark:text-slate-400" dateTime={item.createdAt}>{formatAppDate(item.createdAt, { dateStyle: "medium", timeStyle: "short" })}</time>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{item.message}</p>
                </li>
              ))}
            </ul>
          ) : !feedbackError ? <EmptyState icon={MessageSquareText} title="Belum ada masukan" description="Kiriman dari formulir masukan di website akan muncul di sini."/> : null}
          {feedbackPageCount > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm dark:border-white/10">
              <button type="button" disabled={feedbackPage <= 1 || feedbackLoading} onClick={() => { setFeedbackLoading(true); setFeedbackPage((current) => current - 1); }} className={buttonClass("ghost", "sm")}>Sebelumnya</button>
              <span className="text-slate-500 dark:text-slate-400">Halaman {feedbackPage} dari {feedbackPageCount}</span>
              <button type="button" disabled={feedbackPage >= feedbackPageCount || feedbackLoading} onClick={() => { setFeedbackLoading(true); setFeedbackPage((current) => current + 1); }} className={buttonClass("ghost", "sm")}>Berikutnya</button>
            </div>
          )}
        </Card>
      )}
    </Page>
  );
}


function AdminUserRow({
  user,
  onSave,
  selectable,
  selected,
  onSelect,
  editing,
  onToggleEdit,
}: {
  user: AdminUser;
  onSave: (user: AdminUser, password: string) => Promise<void>;
  selectable: boolean;
  selected: boolean;
  onSelect: (selected: boolean) => void;
  editing: boolean;
  onToggleEdit: () => void;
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
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ ...user, email: email || null, name, jobTitle, phoneWa, isFrozen }, password);
      setPassword("");
      onToggleEdit();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Perubahan akun belum tersimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={editing ? "bg-slate-50/70 dark:bg-white/[.03]" : ""}>
      <div className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
        <input
          type="checkbox"
          checked={selected}
          disabled={!selectable}
          onChange={(event) => onSelect(event.target.checked)}
          aria-label={selectable ? `Pilih ${user.name} untuk pengumuman WhatsApp` : `${user.name} tidak memenuhi syarat pengumuman WhatsApp`}
          title={selectable ? "Pilih untuk pengumuman WhatsApp" : "Tidak memenuhi syarat WhatsApp"}
          className="size-4 shrink-0 disabled:opacity-30"
        />
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-xs font-black text-blue-800 dark:bg-white/10 dark:text-blue-100">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
            <span className="truncate">{user.name}</span>
            {user.isPrimaryAdmin && <Badge>Admin</Badge>}
            {user.isFrozen ? <Badge tone="danger">Dibekukan</Badge> : !user.onboardingCompleted && <Badge tone="warning">Onboarding belum selesai</Badge>}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {displayEmail} · {user.googleEmail ? "Google" : "Email"} · terdaftar {formatAppDate(user.createdAt, { dateStyle: "medium" })}
          </p>
        </div>
        <span className="hidden shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400 md:block">{user.phoneWa || "Tanpa WhatsApp"}</span>
        <button type="button" onClick={onToggleEdit} aria-expanded={editing} className={buttonClass(editing ? "soft" : "secondary", "sm")}>
          {editing ? <ChevronUp size={14}/> : <Pencil size={14}/>}<span className="hidden sm:inline">{editing ? "Tutup" : "Edit"}</span>
        </button>
      </div>
      {editing && (
        <form onSubmit={(event) => void submit(event)} className="px-5 pb-5 sm:px-6 sm:pl-[5.75rem]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Email akun" hint={user.isPrimaryAdmin ? "Email admin utama dikunci." : user.googleEmail && user.googleEmail !== user.email ? `Login Google tetap memakai ${user.googleEmail}.` : undefined}>
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={user.isPrimaryAdmin} maxLength={254} className={fieldClass}/>
            </Field>
            <Field label="Nama"><input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} className={fieldClass}/></Field>
            <Field label="Pekerjaan"><input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} maxLength={80} className={fieldClass}/></Field>
            <Field label="WhatsApp"><input value={phoneWa} onChange={(event) => setPhoneWa(event.target.value)} maxLength={32} className={fieldClass}/></Field>
            <Field label="Kata sandi baru (opsional)"><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={128} autoComplete="new-password" placeholder="Kosongkan jika tidak diubah" className={fieldClass}/></Field>
            <Field label="Akses akun">
              <select value={isFrozen ? "frozen" : "active"} onChange={(event) => setIsFrozen(event.target.value === "frozen")} className={fieldClass}>
                <option value="active">Aktif</option>
                <option value="frozen">Bekukan</option>
              </select>
            </Field>
          </div>
          {error && <Alert tone="error" className="mt-4">{error}</Alert>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onToggleEdit} className={buttonClass("secondary")}>Batal</button>
            <button disabled={busy} className={buttonClass(isFrozen && !user.isFrozen ? "danger" : "primary")}>{busy ? "Menyimpan..." : isFrozen && !user.isFrozen ? "Simpan & bekukan" : "Simpan perubahan"}</button>
          </div>
        </form>
      )}
    </li>
  );
}
