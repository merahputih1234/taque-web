"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { Eye, Megaphone, RefreshCw, Send, Trash2 } from "lucide-react";
import { formatAppDate } from "@/lib/datetime";
import { APP_ANNOUNCEMENT_BODY_MAX, APP_ANNOUNCEMENT_TEMPLATES, APP_ANNOUNCEMENT_TITLE_MAX } from "@/lib/app-announcement-templates";
import { Alert, Card, CardHeader, EmptyState, Field, Modal, Progress, Skeleton, buttonClass, fieldClass } from "@/components/ui";

type Announcement = { id: string; title: string; body: string; sentTo: number; seen: number; createdAt: string };

const TITLE_MAX = APP_ANNOUNCEMENT_TITLE_MAX;
const BODY_MAX = APP_ANNOUNCEMENT_BODY_MAX;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const result = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "Tindakan ini belum berhasil. Coba lagi.");
  return result;
}

/** How the announcement looks as a phone notification, before it is sent. */
function PhonePreview({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl bg-slate-100 p-3 dark:bg-white/5" aria-label="Pratinjau notifikasi HP">
      <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-[#24164f]">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <Image src="/icons/taque-192.png" alt="" width={16} height={16} className="size-4 rounded" />
          <span>TaQue · Pengumuman</span>
          <span className="ml-auto">sekarang</span>
        </div>
        <p className="mt-1.5 truncate text-sm font-bold text-slate-900 dark:text-white">{title.trim() || "Judul pengumuman"}</p>
        <p className="line-clamp-2 text-sm leading-5 text-slate-600 dark:text-slate-300">{body.trim() || "Isi pengumuman tampil di sini."}</p>
      </div>
    </div>
  );
}

export default function AnnouncementsAdmin() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sentNotice, setSentNotice] = useState("");
  const [removing, setRemoving] = useState<Announcement | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const result = await requestJson<{ announcements: Announcement[] }>("/api/admin/announcements");
      setItems(result.announcements);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Riwayat pengumuman belum bisa dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const titleReady = title.trim().length >= 3;
  const bodyReady = body.trim().length >= 5;
  const hasPlaceholder = /\[[^\]]+\]/.test(`${title}\n${body}`);

  function applyTemplate(id: string) {
    const template = APP_ANNOUNCEMENT_TEMPLATES.find((item) => item.id === id);
    if (!template) return;
    if ((title.trim() || body.trim()) && !window.confirm(`Ganti judul dan isi dengan template "${template.title}"?`)) return;
    setSendError("");
    setSentNotice("");
    setTitle(template.title);
    setBody(template.body);
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSendError("");
    setSentNotice("");
    if (!titleReady) return setSendError("Judul minimal 3 karakter.");
    if (!bodyReady) return setSendError("Isi pengumuman minimal 5 karakter.");
    if (hasPlaceholder && !window.confirm("Pesan masih berisi teks dalam [kurung siku] dari template. Tetap kirim apa adanya?")) return;
    setConfirming(true);
  }

  async function send() {
    setSending(true);
    setSendError("");
    try {
      const result = await requestJson<{ id: string; sentTo: number; phones: number }>("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), body: body.trim() }),
      });
      setConfirming(false);
      setTitle("");
      setBody("");
      setSentNotice(
        `Pengumuman terkirim ke ${result.sentTo.toLocaleString("id-ID")} akun · ${result.phones.toLocaleString("id-ID")} perangkat HP.`,
      );
      void load();
    } catch (error) {
      setConfirming(false);
      setSendError(error instanceof Error ? error.message : "Pengumuman belum terkirim. Coba lagi.");
    } finally {
      setSending(false);
    }
  }

  async function remove() {
    if (!removing) return;
    setRemoveBusy(true);
    setRemoveError("");
    try {
      await requestJson(`/api/admin/announcements/${encodeURIComponent(removing.id)}`, { method: "DELETE" });
      setItems((current) => current.filter((item) => item.id !== removing.id));
      setRemoving(null);
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : "Pengumuman belum terhapus. Coba lagi.");
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
      <Card as="form" onSubmit={review} className="lg:col-span-3">
        <CardHeader
          title="Pengumuman aplikasi"
          icon={Megaphone}
          description="Masuk ke tab Notifikasi semua akun aktif, di web dan aplikasi, sekaligus muncul sebagai notifikasi di HP."
        />
        <div className="space-y-4">
          <Field label="Pakai template" hint={hasPlaceholder ? "Ganti bagian dalam [kurung siku] sebelum mengirim." : "Mengisi judul dan isi. Boleh diubah setelahnya."}>
            <select value="" onChange={(event) => applyTemplate(event.target.value)} className={fieldClass}>
              <option value="">Pilih template...</option>
              {APP_ANNOUNCEMENT_TEMPLATES.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </Field>
          <Field label="Judul" hint={`${title.length}/${TITLE_MAX} karakter`}>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={TITLE_MAX}
              required
              placeholder="Contoh: Fitur baru: notifikasi di HP"
              className={fieldClass}
            />
          </Field>
          <Field label="Isi pengumuman" hint={`${body.length}/${BODY_MAX} karakter. Baris baru tetap tampil apa adanya.`}>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={BODY_MAX}
              rows={7}
              required
              placeholder="Tulis kabar yang ingin disampaikan ke semua pengguna..."
              className={`${fieldClass} resize-y`}
            />
          </Field>
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">Pratinjau di HP</p>
            <PhonePreview title={title} body={body} />
          </div>
        </div>
        {sendError && <Alert tone="error" className="mt-4">{sendError}</Alert>}
        {sentNotice && <Alert tone="success" className="mt-4">{sentNotice}</Alert>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/10">
          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Akun yang dibekukan tidak menerima pengumuman.</p>
          <button disabled={sending || !titleReady || !bodyReady} className={buttonClass("primary")}>
            <Send size={16} />Kirim ke semua akun
          </button>
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader
          title="Riwayat"
          icon={Eye}
          description="Berapa akun yang sudah membuka tab Notifikasi sejak pengumuman dikirim."
          action={
            <button type="button" onClick={() => void load()} disabled={loading} className={buttonClass("ghost", "icon", "size-9")} aria-label="Muat ulang riwayat">
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          }
        />
        {loadError && <Alert tone="error" className="mb-4">{loadError}</Alert>}
        {loading && items.length === 0 ? (
          <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-24" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={Megaphone} title="Belum ada pengumuman" description="Pengumuman yang dikirim akan tercatat di sini." />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const percent = item.sentTo ? (item.seen / item.sentTo) * 100 : 0;
              return (
                <li key={item.id} className="rounded-2xl border border-slate-100 p-4 dark:border-white/10">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold leading-snug text-slate-900 dark:text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatAppDate(item.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveError("");
                        setRemoving(item);
                      }}
                      className={buttonClass("ghost", "icon", "-mr-2 -mt-1 size-9 text-red-600 dark:text-red-300")}
                      aria-label={`Hapus pengumuman ${item.title}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{item.body}</p>
                  <div className="mt-3">
                    <Progress value={percent} tone="income" label={`Dilihat ${item.seen} dari ${item.sentTo} akun`} />
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      Dilihat {item.seen.toLocaleString("id-ID")} dari {item.sentTo.toLocaleString("id-ID")} akun
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {confirming && (
        <Modal
          title="Kirim pengumuman?"
          description="Masuk ke semua akun aktif dan langsung muncul di HP. Isi tidak bisa diubah setelah terkirim."
          onClose={() => (sending ? undefined : setConfirming(false))}
          footer={
            <>
              <button type="button" onClick={() => setConfirming(false)} disabled={sending} className={buttonClass("secondary")}>Batal</button>
              <button type="button" onClick={() => void send()} disabled={sending} className={buttonClass("primary")}>
                <Send size={16} />{sending ? "Mengirim..." : "Kirim sekarang"}
              </button>
            </>
          }
        >
          <PhonePreview title={title} body={body} />
          <p className="mt-4 whitespace-pre-line break-words text-sm leading-6 text-slate-700 dark:text-slate-200">{body.trim()}</p>
        </Modal>
      )}

      {removing && (
        <Modal
          title="Hapus pengumuman?"
          description="Pengumuman hilang dari tab Notifikasi semua akun. Notifikasi yang sudah tampil di HP tidak bisa ditarik."
          onClose={() => (removeBusy ? undefined : setRemoving(null))}
          footer={
            <>
              <button type="button" onClick={() => setRemoving(null)} disabled={removeBusy} className={buttonClass("secondary")}>Batal</button>
              <button type="button" onClick={() => void remove()} disabled={removeBusy} className={buttonClass("danger")}>
                <Trash2 size={16} />{removeBusy ? "Menghapus..." : "Hapus"}
              </button>
            </>
          }
        >
          <p className="font-bold text-slate-900 dark:text-white">{removing.title}</p>
          <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{removing.body}</p>
          {removeError && <Alert tone="error" className="mt-4">{removeError}</Alert>}
        </Modal>
      )}
    </div>
  );
}
