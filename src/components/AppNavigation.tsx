"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, CreditCard, Home, PiggyBank, ShieldCheck, SlidersHorizontal, Sparkles, UserRound } from "lucide-react";

const items = [
  { href: "/dompet", label: "Dompet", mobileLabel: "Dompet", icon: Home },
  { href: "/tabungan", label: "Target tabungan", mobileLabel: "Target", icon: PiggyBank },
  { href: "/chat", label: "Chat Dyna", mobileLabel: "Chat", icon: Bot },
  { href: "/budget", label: "Budget", mobileLabel: "Budget", icon: SlidersHorizontal },
  { href: "/kredit", label: "Utang & piutang", mobileLabel: "Kredit", icon: CreditCard },
  { href: "/profil", label: "Profil", mobileLabel: "Profil", icon: UserRound },
];

const websiteItem = { href: "/welcome", label: "Website utama", mobileLabel: "Website", icon: Sparkles };
const adminItem = { href: "/admin", label: "Admin", mobileLabel: "Admin", icon: ShieldCheck };

export default function AppNavigation({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const desktopItems = isAdmin ? [...items, websiteItem, adminItem] : [...items, websiteItem];
  const mobileItems = [items[0], items[1], items[3], items[2], items[4], items[5], ...(isAdmin ? [adminItem] : [])];

  return (
    <>
      <aside className="glass-panel fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-blue-100/80 bg-white/95 px-4 py-5 shadow-[8px_0_30px_-28px_rgba(54,24,76,.35)] backdrop-blur dark:border-slate-800 dark:bg-slate-900 md:flex">
        <Link href="/chat" aria-label="TaQue, halaman utama" className="glass-panel glass-tint-violet mb-7 flex flex-col items-center rounded-3xl border border-blue-100/70 bg-white px-3 py-2 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <Image src="/taque-logo.png" alt="TaQue — Tabungan Que" width={768} height={768} className="h-[116px] w-[116px] object-contain" />
          <span className="-mt-1 text-[11px] font-semibold tracking-wide text-slate-500">Kelola keuangan dengan tenang</span>
        </Link>

        <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-slate-400">Menu utama</p>
        <nav aria-label="Navigasi utama" className="space-y-1.5">
          {desktopItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-bold transition-colors ${
                  active
                    ? "bg-blue-700 text-white shadow-md shadow-blue-900/15"
                    : "text-slate-600 hover:bg-blue-50 hover:text-blue-800 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon size={19} strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="glass-panel glass-tint-brand relative mt-auto overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-600 p-4 text-white">
          <span aria-hidden className="absolute -right-5 -top-7 size-20 rounded-full border-[10px] border-white/10" />
          <span className="relative grid size-8 place-items-center rounded-xl bg-white/15 text-amber-300"><PiggyBank size={17} /></span>
          <p className="relative mt-3 text-sm font-extrabold">Mulai dari hari ini</p>
          <p className="relative mt-1 text-xs leading-5 text-white/80">Catat uangmu, lalu lihat ke mana perginya.</p>
        </div>
      </aside>

      <nav aria-label="Navigasi bawah" className={`mobile-app-nav glass-panel fixed inset-x-0 bottom-0 z-30 grid ${isAdmin ? "grid-cols-7" : "grid-cols-6"} border-t border-blue-100/80 bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),7px)] pt-1.5 shadow-[0_-8px_24px_-24px_rgba(54,24,76,.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900 md:hidden`}>
        {mobileItems.map(({ href, label, mobileLabel, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          const featured = href === "/chat";
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-xl text-[9px] font-bold transition-colors ${
                featured ? "-translate-y-1.5 py-0 text-[10px]" : "py-1"
              } ${
                active ? "text-blue-800 dark:text-blue-300" : "text-slate-400"
              }`}
            >
              <span className={`grid place-items-center rounded-xl ${
                featured
                  ? "size-12 bg-gradient-to-br from-blue-700 to-indigo-600 text-white shadow-lg shadow-blue-900/20 ring-4 ring-white dark:ring-slate-900"
                  : `size-8 ${active ? "bg-blue-100 dark:bg-blue-950" : ""}`
              }`}>
                <Icon size={featured ? 23 : 18} strokeWidth={active || featured ? 2.5 : 2} />
              </span>
              <span className="truncate">{mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
