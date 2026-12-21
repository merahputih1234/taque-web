"use client";

import { useEffect, useState } from "react";

type SiteContent = {
  announcementTitle: string;
  announcementBody: string;
  announcementEnabled: boolean;
};

export default function SiteAnnouncement() {
  const [content, setContent] = useState<SiteContent | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/site-content", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Pengumuman belum bisa dimuat.");
        return response.json() as Promise<{ content: SiteContent }>;
      })
      .then((result) => {
        if (active) setContent(result.content);
      })
      .catch(() => {
        if (active) setError("Pengumuman belum bisa dimuat. Coba muat ulang halaman.");
      });

    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 lg:px-8">
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>
      </div>
    );
  }
  if (!content?.announcementEnabled || !content.announcementBody.trim()) return null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 md:pt-6 lg:px-8">
      <aside role="status" className="flex gap-3 rounded-2xl border border-blue-100 bg-white px-4 py-3 text-slate-800 shadow-sm dark:border-white/10 dark:bg-[#1d1242] dark:text-slate-100 sm:px-5">
        <span aria-hidden className="mt-1 h-auto w-1 shrink-0 rounded-full bg-amber-500" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{content.announcementTitle}</h2>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">{content.announcementBody}</p>
        </div>
      </aside>
    </div>
  );
}
