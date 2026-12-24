"use client";

import { useCallback, useEffect, useState } from "react";
import { History, RefreshCw } from "lucide-react";
import { formatAppDate } from "@/lib/datetime";
import { Alert, Card, CardHeader, EmptyState, Skeleton, buttonClass } from "@/components/ui";

type AnnouncementLog = {
  id: string;
  message: string;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdBy: string;
  createdAt: string;
};

const LOAD_ERROR = "Riwayat pengumuman WhatsApp belum bisa dimuat.";

/** Riwayat pengumuman WhatsApp yang dikirim admin. Berubah setiap `refreshKey` naik, misalnya setelah kiriman baru. */
export default function WhatsAppAnnouncementLog({ refreshKey }: { refreshKey: number }) {
  const [logs, setLogs] = useState<AnnouncementLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/whatsapp-announcement", { cache: "no-store" });
      const result = await response.json().catch(() => ({})) as { logs?: AnnouncementLog[]; error?: string };
      if (!response.ok) throw new Error(result.error || LOAD_ERROR);
      setLogs(result.logs ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, refreshKey]);

  return (
    <Card className="lg:col-span-3">
      <CardHeader
        title="Riwayat pengumuman WhatsApp"
        icon={History}
        description="Setiap pengiriman dari formulir di atas tercatat di sini, lengkap dengan jumlah yang gagal."
        action={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className={buttonClass("ghost", "icon", "size-9")}
            aria-label="Muat ulang riwayat pengumuman WhatsApp"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        }
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && logs.length === 0 ? (
        <div className="space-y-3">{[0, 1].map((key) => <Skeleton key={key} className="h-20" />)}</div>
      ) : logs.length === 0 ? (
        <EmptyState icon={History} title="Belum ada pengumuman" description="Pengumuman WhatsApp yang dikirim akan tercatat di sini." />
      ) : (
        <ul className="space-y-3">
          {logs.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-100 p-4 dark:border-white/10">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatAppDate(item.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} · oleh {item.createdBy}
                </p>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Terkirim {item.sentCount.toLocaleString("id-ID")} dari {item.recipientCount.toLocaleString("id-ID")} akun
                  {item.failedCount > 0 && <span className="text-red-600 dark:text-red-300"> · gagal {item.failedCount.toLocaleString("id-ID")}</span>}
                </p>
              </div>
              <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{item.message}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
