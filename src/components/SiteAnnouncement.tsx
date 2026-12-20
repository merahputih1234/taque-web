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
    return <p role="alert" className="mx-auto mt-4 w-[calc(100%-2rem)] max-w-6xl text-sm text-red-700 dark:text-red-300">{error}</p>;
  }
  if (!content?.announcementEnabled || !content.announcementBody.trim()) return null;

  return (
    <aside role="status" className="glass-panel glass-tint-violet mx-auto mt-4 w-[calc(100%-2rem)] max-w-6xl rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-blue-950 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-100 sm:px-6">
      <h2 className="font-bold">{content.announcementTitle}</h2>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{content.announcementBody}</p>
    </aside>
  );
}
