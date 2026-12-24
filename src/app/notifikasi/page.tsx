"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft, ArrowUpRight, BadgeCheck, Bell, CalendarClock, ChevronRight, HandCoins, Megaphone, PiggyBank,
  RotateCw, SlidersHorizontal, Target, Trophy,
} from "lucide-react";
import { formatAppDate, getAppDateKey } from "@/lib/datetime";
import { Alert, EmptyState, Page, PageHeader, Segmented, Skeleton, buttonClass } from "@/components/ui";
import { NOTICES_SEEN_EVENT } from "@/components/useUnreadNotices";

type NoticeKind = "ANNOUNCEMENT" | "TRANSACTION" | "SAVINGS" | "TARGET" | "CREDIT" | "BUDGET";
type Notice = { id: string; kind: NoticeKind; title: string; body: string; target: string | null; createdAt: string; read: boolean };
type NoticePage = { items: Notice[]; unread: number; nextBefore: string | null };
type Group = "semua" | "pengumuman" | "transaksi" | "target" | "kredit" | "budget";
type IconType = ComponentType<{ size?: number; className?: string }>;

const GROUPS: ReadonlyArray<{ value: Group; label: string }> = [
  { value: "semua", label: "Semua" },
  { value: "pengumuman", label: "Pengumuman" },
  { value: "transaksi", label: "Transaksi" },
  { value: "target", label: "Target" },
  { value: "kredit", label: "Kredit" },
  { value: "budget", label: "Budget" },
];

const PAGE_SIZE = 30;
const LONG_BODY = 220;

const DESTINATIONS: Record<string, string> = {
  dompet: "/dompet",
  target: "/tabungan",
  kredit: "/kredit",
  budget: "/budget",
};

/** Icon and colour for one entry, read from its kind and, where one kind has several moments, its title. */
function lookOf(notice: Notice): { icon: IconType; tone: string } {
  const title = notice.title.toLowerCase();
  switch (notice.kind) {
    case "ANNOUNCEMENT":
      return { icon: Megaphone, tone: "bg-blue-600 text-white dark:bg-blue-500" };
    case "TRANSACTION":
      return title.startsWith("pemasukan")
        ? { icon: ArrowDownLeft, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" }
        : { icon: ArrowUpRight, tone: "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300" };
    case "SAVINGS":
      return { icon: PiggyBank, tone: "bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300" };
    case "TARGET":
      return title.includes("tercapai")
        ? { icon: Trophy, tone: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" }
        : title.includes("tinggal") || title.includes("berakhir")
          ? { icon: CalendarClock, tone: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" }
          : { icon: Target, tone: "bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300" };
    case "CREDIT":
      return title.includes("lunas")
        ? { icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" }
        : title.includes("jatuh tempo")
          ? { icon: CalendarClock, tone: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" }
          : { icon: HandCoins, tone: "bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300" };
    case "BUDGET":
      return { icon: SlidersHorizontal, tone: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" };
  }
}

function dayLabel(dateKey: string, sample: string, now: Date) {
  const today = getAppDateKey(now);
  const yesterday = getAppDateKey(new Date(now.getTime() - 86_400_000));
  if (dateKey === today) return "Hari ini";
  if (dateKey === yesterday) return "Kemarin";
  const sameYear = dateKey.slice(0, 4) === today.slice(0, 4);
  return formatAppDate(sample, { weekday: "long", day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }) });
}

function groupByDay(items: Notice[]) {
  const days: Array<{ key: string; items: Notice[] }> = [];
  for (const item of items) {
    const key = getAppDateKey(new Date(item.createdAt));
    const last = days.at(-1);
    if (last?.key === key) last.items.push(item);
    else days.push({ key, items: [item] });
  }
  return days;
}

function timeOf(value: string) {
  return formatAppDate(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

export default function NotifikasiPage() {
  const router = useRouter();
  const [group, setGroup] = useState<Group>("semua");
  const [items, setItems] = useState<Notice[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const markedSeen = useRef(false);

  const fetchPage = useCallback(async (selected: Group, before?: string) => {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), group: selected });
    if (before) params.set("before", before);
    const response = await fetch(`/api/notifications?${params}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Notifikasi belum bisa dimuat.");
    return response.json() as Promise<NoticePage>;
  }, []);

  /* Opening the tab counts as seeing everything: the highlight stays for this visit, the badge goes to zero. */
  const markAllSeen = useCallback(async (unread: number) => {
    if (markedSeen.current) return;
    markedSeen.current = true;
    if (unread > 0) {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      }).catch(() => null);
      if (!response?.ok) {
        markedSeen.current = false;
        return;
      }
    }
    window.dispatchEvent(new Event(NOTICES_SEEN_EVENT));
  }, []);

  const load = useCallback(async (selected: Group) => {
    setStatus("loading");
    setMoreError("");
    try {
      const page = await fetchPage(selected);
      setItems(page.items);
      setNextBefore(page.nextBefore);
      setStatus("ready");
      void markAllSeen(page.unread);
    } catch {
      setStatus("error");
    }
  }, [fetchPage, markAllSeen]);

  useEffect(() => {
    // Sinkronisasi dengan server: daftar dimuat ulang setiap kali filter berganti.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(group);
  }, [group, load]);

  async function loadMore() {
    if (!nextBefore) return;
    setLoadingMore(true);
    setMoreError("");
    try {
      const page = await fetchPage(group, nextBefore);
      setItems((current) => {
        const known = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !known.has(item.id))];
      });
      setNextBefore(page.nextBefore);
    } catch {
      setMoreError("Notifikasi lama belum bisa dimuat. Coba lagi.");
    } finally {
      setLoadingMore(false);
    }
  }

  const now = new Date();
  const days = groupByDay(items);
  const groupLabel = GROUPS.find((option) => option.value === group)?.label.toLowerCase();

  return (
    <Page width="narrow">
      <PageHeader
        eyebrow="Pusat info"
        title="Notifikasi"
        description="Catatan pemasukan dan pengeluaran, tabungan, kredit, target, budget, dan pengumuman dari Admin TaQue. Semua juga dikirim ke HP lewat aplikasi Android TaQue."
      />

      <Segmented label="Jenis notifikasi" value={group} onChange={setGroup} options={GROUPS} className="mb-5" />

      {status === "loading" && (
        <div className="space-y-3" aria-busy="true" aria-label="Memuat notifikasi">
          {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-20 w-full rounded-2xl" />)}
        </div>
      )}

      {status === "error" && (
        <Alert tone="error" title="Notifikasi belum bisa dimuat">
          <span className="block">Periksa koneksi internet, lalu coba lagi.</span>
          <button type="button" onClick={() => void load(group)} className={buttonClass("secondary", "sm", "mt-3")}>
            <RotateCw size={15} /> Coba lagi
          </button>
        </Alert>
      )}

      {status === "ready" && items.length === 0 && (
        <EmptyState
          icon={Bell}
          title={group === "semua" ? "Belum ada notifikasi" : `Belum ada notifikasi ${groupLabel}`}
          description="Setiap catatan baru, setoran tabungan, pembayaran kredit, pengingat jatuh tempo, dan pengumuman Admin TaQue akan muncul di sini."
        />
      )}

      {status === "ready" && items.length > 0 && (
        <div className="space-y-6">
          {days.map((day) => (
            <section key={day.key} aria-label={dayLabel(day.key, day.items[0].createdAt, now)}>
              <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {dayLabel(day.key, day.items[0].createdAt, now)}
              </h2>
              <ul className="ui-card divide-y divide-slate-100 overflow-hidden p-0 dark:divide-white/10">
                {day.items.map((notice) => {
                  const { icon: Icon, tone } = lookOf(notice);
                  const destination = notice.target ? DESTINATIONS[notice.target] : undefined;
                  const announcement = notice.kind === "ANNOUNCEMENT";
                  const long = announcement && notice.body.length > LONG_BODY;
                  const open = expanded[notice.id] ?? false;
                  const unreadClass = notice.read ? "" : "bg-blue-50/60 dark:bg-blue-400/[0.06]";
                  const content = (
                    <>
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`} aria-hidden>
                        <Icon size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            {announcement && (
                              <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                                Admin TaQue
                              </span>
                            )}
                            <span className="block text-sm font-bold leading-snug text-slate-900 dark:text-white">{notice.title}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {!notice.read && <span className="size-2 rounded-full bg-blue-600 dark:bg-blue-400" aria-label="Baru" />}
                            {timeOf(notice.createdAt)}
                          </span>
                        </span>
                        <span
                          className={`mt-1 block text-sm leading-6 text-slate-600 dark:text-slate-300 ${announcement ? "whitespace-pre-line break-words" : ""} ${long && !open ? "line-clamp-4" : ""}`}
                        >
                          {notice.body}
                        </span>
                      </span>
                      {destination && <ChevronRight size={18} className="mt-2.5 shrink-0 text-slate-400" aria-hidden />}
                    </>
                  );
                  return (
                    <li key={notice.id} className={unreadClass}>
                      {destination ? (
                        <button
                          type="button"
                          onClick={() => router.push(destination)}
                          className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5 sm:px-5"
                        >
                          {content}
                        </button>
                      ) : (
                        <div className="px-4 py-3.5 sm:px-5">
                          <div className="flex items-start gap-3">{content}</div>
                          {long && (
                            <button
                              type="button"
                              onClick={() => setExpanded((current) => ({ ...current, [notice.id]: !open }))}
                              className="ml-[3.25rem] mt-1 text-sm font-bold text-blue-700 hover:underline dark:text-blue-300"
                              aria-expanded={open}
                            >
                              {open ? "Tutup" : "Baca selengkapnya"}
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {moreError && <Alert tone="error">{moreError}</Alert>}
          {nextBefore && (
            <div className="flex justify-center">
              <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className={buttonClass("secondary", "md")}>
                {loadingMore ? "Memuat…" : "Muat notifikasi lama"}
              </button>
            </div>
          )}
        </div>
      )}
    </Page>
  );
}
