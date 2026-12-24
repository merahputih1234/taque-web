"use client";

import { useEffect, useState } from "react";

/** Sent by the Notifikasi page once it has marked everything as seen. */
export const NOTICES_SEEN_EVENT = "taque:notices-seen";

const REFRESH_MS = 60_000;

/** How many Notifikasi entries the user has not seen; refreshed on navigation, focus and every minute. */
export function useUnreadNotices(pathname: string) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () => {
      if (document.hidden) return;
      fetch("/api/notifications?limit=0", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() as Promise<{ unread: number }> : null))
        .then((result) => {
          if (active && result) setUnread(result.unread);
        })
        .catch(() => undefined);
    };
    const seen = () => setUnread(0);
    load();
    const interval = window.setInterval(load, REFRESH_MS);
    window.addEventListener("focus", load);
    window.addEventListener(NOTICES_SEEN_EVENT, seen);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", load);
      window.removeEventListener(NOTICES_SEEN_EVENT, seen);
    };
  }, [pathname]);

  return unread;
}

export function unreadLabel(count: number) {
  return count > 99 ? "99+" : String(count);
}
