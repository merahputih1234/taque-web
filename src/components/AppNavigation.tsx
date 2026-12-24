"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Bot, CreditCard, Home, PiggyBank, ShieldCheck, SlidersHorizontal, Sparkles, UserRound } from "lucide-react";
import { unreadLabel, useUnreadNotices } from "@/components/useUnreadNotices";

const items = [
  { href: "/dompet", label: "Dompet", mobileLabel: "Dompet", icon: Home },
  { href: "/tabungan", label: "Target tabungan", mobileLabel: "Target", icon: PiggyBank },
  { href: "/chat", label: "Chat Dyna", mobileLabel: "Chat", icon: Bot },
  { href: "/budget", label: "Budget", mobileLabel: "Budget", icon: SlidersHorizontal },
  { href: "/kredit", label: "Utang & piutang", mobileLabel: "Kredit", icon: CreditCard },
  // "Notifikasi" does not fit a phone's menu slot; the page itself is titled in full.
  { href: "/notifikasi", label: "Notifikasi", mobileLabel: "Notif", icon: Bell },
  { href: "/profil", label: "Profil", mobileLabel: "Profil", icon: UserRound },
];

const websiteItem = { href: "/welcome", label: "Website utama", mobileLabel: "Website", icon: Sparkles };
const adminItem = { href: "/admin", label: "Admin", mobileLabel: "Admin", icon: ShieldCheck };

export default function AppNavigation({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const desktopItems = isAdmin ? [...items, websiteItem, adminItem] : [...items, websiteItem];
  const mobileItems = [items[0], items[1], items[3], items[2], items[4], items[5], items[6], ...(isAdmin ? [adminItem] : [])];
  const unread = useUnreadNotices(pathname);
  const badge = (href: string) => (href === "/notifikasi" && unread > 0 ? unreadLabel(unread) : null);

  const chatAt = mobileItems.findIndex((item) => item.href === "/chat");
  const renderMobileItem = ({ href, label, mobileLabel, icon: Icon }: (typeof mobileItems)[number]) => {
    const active = pathname === href || (href !== "/" && pathname.startsWith(href));
    const featured = href === "/chat";
    return (
      <Link
        key={href}
        href={href}
        aria-label={badge(href) ? `${label}, ${unread} belum dilihat` : label}
        aria-current={active ? "page" : undefined}
        className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl text-[9px] font-bold transition-colors ${
          featured ? "-translate-y-2 py-0 text-[10px]" : "py-1"
        } ${
          active ? "text-[#26135c] dark:text-white" : "text-[#9a90b5]"
        }`}
      >
        {featured ? (
          <span className="relative grid h-14 w-12 place-items-center">
            <span aria-hidden className={`hex-badge absolute inset-0 ${active ? "bg-[#f59a2a]" : "bg-[#17aeb4]"}`} />
            <span className="taque-mobile-featured absolute inset-[3px] grid place-items-center text-white">
              <Icon size={22} strokeWidth={2.5} />
            </span>
          </span>
        ) : (
          <span className={`relative grid size-8 place-items-center rounded-xl ${active ? "bg-[#f4f0fd] text-[#26135c] dark:bg-white/10 dark:text-white" : ""}`}>
            <Icon size={18} strokeWidth={active ? 2.5 : 2} />
            {badge(href) && (
              <span aria-hidden className="absolute -right-1.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#e5484d] px-1 text-[9px] font-extrabold leading-none text-white ring-2 ring-white dark:ring-[#1d1242]">
                {badge(href)}
              </span>
            )}
          </span>
        )}
        <span className="truncate">{mobileLabel}</span>
        {active && !featured && <span aria-hidden className="h-1 w-4 rounded-full bg-[#f59a2a]" />}
      </Link>
    );
  };

  return (
    <>
      <aside className="taque-sidebar fixed inset-y-0 left-0 z-30 hidden w-60 flex-col px-4 py-5 md:flex">
        <Link href="/chat" aria-label="TaQue, halaman utama" className="mb-7 flex items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5 shadow-lg shadow-black/20">
          <Image src="/taque-mark.png" alt="" width={160} height={160} className="h-10 w-10 object-contain" />
          <span className="min-w-0 leading-tight">
            <span className="taque-wordmark block text-xl !text-[#26135c]">Ta<span>Que</span></span>
            <span className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#5b5078]">Tabungan Que</span>
          </span>
        </Link>

        <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#a99ccf]">Menu utama</p>
        <nav aria-label="Navigasi utama" className="space-y-1">
          {desktopItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={badge(href) ? `${label}, ${unread} belum dilihat` : undefined}
                className="taque-sidebar-link flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-bold"
              >
                <Icon size={19} strokeWidth={active ? 2.4 : 2} />
                <span className="min-w-0 flex-1">{label}</span>
                {badge(href) && (
                  <span aria-hidden className="grid h-5 min-w-5 place-items-center rounded-full bg-[#e5484d] px-1.5 text-[11px] font-extrabold text-white">
                    {badge(href)}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="relative mt-auto overflow-hidden rounded-2xl border border-white/10 bg-white/[.07] p-4">
          <span aria-hidden className="hex-badge absolute -right-4 -top-5 h-20 w-[4.5rem] bg-[#17aeb4]/25" />
          <span className="hex-badge relative h-9 w-8 bg-[#f59a2a] text-[#2b1600]"><PiggyBank size={16} /></span>
          <p className="relative mt-3 text-sm font-extrabold text-white">Mulai dari hari ini</p>
          <p className="relative mt-1 text-xs leading-5 text-[#cfc3f0]">Catat uangmu, lalu lihat ke mana perginya.</p>
        </div>
      </aside>

      {/* Chat always sits in the middle: the items before and after it share equal halves. */}
      <nav aria-label="Navigasi bawah" className="mobile-app-nav fixed inset-x-0 bottom-0 z-30 flex border-t border-[#ece6f8] bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),7px)] pt-1.5 shadow-[0_-10px_30px_-24px_rgba(38,19,92,.6)] backdrop-blur dark:border-[#33265f] dark:bg-[#1d1242]/95 md:hidden">
        <div className="flex min-w-0 flex-[3]">{mobileItems.slice(0, chatAt).map(renderMobileItem)}</div>
        <div className="flex min-w-0 flex-1">{renderMobileItem(mobileItems[chatAt])}</div>
        <div className="flex min-w-0 flex-[3]">{mobileItems.slice(chatAt + 1).map(renderMobileItem)}</div>
      </nav>
    </>
  );
}
