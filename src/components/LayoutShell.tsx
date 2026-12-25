"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import AppNavigation from "@/components/AppNavigation";
import DynaCompanion from "@/components/DynaCompanion";
import SiteAnnouncement from "@/components/SiteAnnouncement";
import OfflineSupport from "@/components/OfflineSupport";

function WibClock() {
  const [time, setTime] = useState("--:--:--");

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const update = () => setTime(formatter.format(new Date()));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className="wib-clock-row mx-auto flex max-w-6xl justify-end px-4 py-1.5 text-[11px] font-semibold tabular-nums text-slate-500 sm:px-7 dark:text-slate-300">
      <time aria-label="Waktu WIB">{time} WIB</time>
    </div>
  );
}

export default function LayoutShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublicPage = [
    "/login",
    "/register",
    "/verify-email",
    "/forgot-password",
    "/welcome",
    "/warque",
    "/kebijakan-privasi",
    "/ketentuan-penggunaan",
  ].includes(pathname);
  const isOnboardingPage = pathname === "/onboarding";
  const [gateResult, setGateResult] = useState<{ pathname: string; error?: string; isAdmin?: boolean; userId?: string } | null>(null);
  const gateState = isPublicPage
    ? "ready"
    : gateResult?.pathname !== pathname
      ? "checking"
      : gateResult.error
        ? "error"
        : "ready";
  const showDynaCompanion = !isPublicPage
    && gateState === "ready"
    && pathname !== "/"
    && pathname !== "/chat"
    && pathname !== "/dompet"
    && pathname !== "/profil"
    && !pathname.startsWith("/admin");

  useEffect(() => {
    if (isPublicPage) return;

    let active = true;
    fetch("/api/onboarding", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          await signOut({ redirect: false });
          router.replace("/login");
          return null;
        }
        if (!response.ok) throw new Error("Kami belum bisa memeriksa status akunmu. Coba lagi sebentar.");
        return response.json() as Promise<{ onboardingCompleted: boolean; isAdmin: boolean; userId: string }>;
      })
      .then((result) => {
        if (!active || !result) return;
        if (result.isAdmin && isOnboardingPage) {
          router.replace("/admin");
          return;
        }
        if (!result.onboardingCompleted && !result.isAdmin && !isOnboardingPage) {
          router.replace("/onboarding");
          return;
        }
        if (result.onboardingCompleted && isOnboardingPage) {
          router.replace("/chat");
          return;
        }
        localStorage.setItem("taque-offline-owner", result.userId);
        setGateResult({ pathname, isAdmin: result.isAdmin, userId: result.userId });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setGateResult({
          pathname,
          error: error instanceof Error ? error.message : "Kami belum bisa memeriksa status akunmu. Coba lagi sebentar.",
        });
      });

    return () => {
      active = false;
    };
  }, [isOnboardingPage, isPublicPage, pathname, router]);

  return (
    <>
      {!isPublicPage && gateState === "ready" && gateResult?.userId && <OfflineSupport userId={gateResult.userId} />}
      {!isPublicPage && !isOnboardingPage && gateState === "ready" && <AppNavigation isAdmin={Boolean(gateResult?.isAdmin)} />}
      {showDynaCompanion && <DynaCompanion />}
      <div className={isPublicPage || isOnboardingPage ? "min-h-screen" : `app-shell-content min-h-screen md:pl-60 ${pathname === "/chat" && gateState === "ready" ? "chat-shell" : ""}`}>
        {isPublicPage ? (
          <>
            <WibClock />
            {children}
          </>
        ) : gateState === "ready" ? (
          <>
            <SiteAnnouncement />
            {isOnboardingPage && <WibClock />}
            {children}
          </>
        ) : gateState === "error" ? (
          <main className="grid min-h-screen place-items-center p-6">
            <div className="glass-panel max-w-md rounded-2xl bg-white p-6 text-center shadow-sm dark:bg-slate-900">
              <p role="alert" className="text-sm text-red-700 dark:text-red-300">{gateResult?.error}</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white">Coba lagi</button>
            </div>
          </main>
        ) : (
          <main className="grid min-h-screen place-items-center p-6 text-sm text-slate-600 dark:text-slate-300">Sebentar, kami siapkan akunmu...</main>
        )}
      </div>
    </>
  );
}
