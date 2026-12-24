import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, CheckCircle2, MessageSquareText } from "lucide-react";
import type { LegalDocument } from "@/lib/legal-content";

export default function LegalInfoPage({ document }: { document: LegalDocument }) {
  const { title, description, updated, highlights, sections } = document;
  return (
    <main className="min-h-screen bg-[#f6f3fd] text-[#1f1240] dark:bg-[#140b30] dark:text-white">
      <header className="relative overflow-hidden bg-[#26135c] px-4 pb-28 pt-6 text-white sm:px-6 lg:px-8" style={{ backgroundImage: "var(--hex-pattern)" }}>
        <div aria-hidden className="absolute -right-24 -top-24 aspect-square w-[26rem] bg-[#2f1874]" style={{ clipPath: "var(--hex-clip)" }} />
        <div className="relative mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link href="/welcome" className="flex items-center gap-2.5 rounded-2xl bg-white px-3 py-2 shadow-lg shadow-black/25">
            <Image src="/taque-mark.png" alt="" width={160} height={160} className="h-9 w-9 object-contain" />
            <span className="taque-wordmark text-xl !text-[#26135c]">Ta<span>Que</span></span>
          </Link>
          <Link href="/welcome" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-[#d4c9f3] transition hover:text-white">
            <ArrowLeft size={16} aria-hidden /> Kembali ke TaQue
          </Link>
        </div>
        <div className="relative mx-auto mt-12 max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#5fe3e6]">TaQue · Tabungan Que</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl leading-7 text-[#d4c9f3]">{description}</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-[#e6defb]">
            <CalendarCheck size={14} aria-hidden /> Berlaku sejak {updated}
          </p>
        </div>
      </header>

      <div className="mx-auto -mt-16 max-w-3xl px-4 pb-16 sm:px-6 lg:px-0">
        <section aria-label="Ringkasan" className="relative grid gap-3 sm:grid-cols-3">
          {highlights.map((item) => (
            <div key={item.title} className="rounded-3xl border border-[#ece6f8] bg-white p-5 shadow-lg shadow-[#26135c]/10 dark:border-[#33265f] dark:bg-[#1d1242]">
              <CheckCircle2 size={20} className="text-[#17aeb4]" aria-hidden />
              <h2 className="mt-3 font-extrabold leading-snug">{item.title}</h2>
              <p className="mt-1 text-sm leading-6 text-[#5b5078] dark:text-[#b8acd9]">{item.text}</p>
            </div>
          ))}
        </section>

        <article className="relative mt-5 rounded-[28px] border border-[#ece6f8] bg-white p-6 shadow-xl shadow-[#26135c]/10 sm:p-10 dark:border-[#33265f] dark:bg-[#1d1242]">
          <div className="space-y-8">
            {sections.map((section, index) => (
              <section key={section.title} className="grid grid-cols-[2.75rem_1fr] gap-4">
                <span
                  className="grid h-12 w-11 place-items-center bg-[#f4f0fd] text-sm font-extrabold text-[#4b2a8f] dark:bg-[#26135c] dark:text-[#5fe3e6]"
                  style={{ clipPath: "var(--hex-clip)" }}
                  aria-hidden
                >
                  {index + 1}
                </span>
                <div>
                  <h2 className="pt-2.5 text-lg font-extrabold">{section.title}</h2>
                  <div className="mt-2 space-y-3 text-[15px] leading-7 text-[#5b5078] dark:text-[#b8acd9]">
                    {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  </div>
                </div>
              </section>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-4 rounded-3xl bg-[#f4f0fd] p-5 sm:flex-row sm:items-center sm:justify-between dark:bg-[#26135c]">
            <div>
              <p className="font-extrabold">Masih ada pertanyaan?</p>
              <p className="mt-1 text-sm leading-6 text-[#5b5078] dark:text-[#b8acd9]">Tim TaQue membaca setiap pesan yang masuk lewat formulir masukan.</p>
            </div>
            <Link
              href="/welcome#masukan"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#26135c] px-4 text-sm font-bold text-white transition hover:bg-[#341c78] dark:bg-[#f59a2a] dark:text-[#2b1600]"
            >
              <MessageSquareText size={16} aria-hidden /> Kirim pertanyaan
            </Link>
          </div>
        </article>

        <nav aria-label="Dokumen lain" className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-bold text-[#4b2a8f] dark:text-[#a98bff]">
          <Link href="/kebijakan-privasi" className="hover:underline">Kebijakan Privasi</Link>
          <Link href="/ketentuan-penggunaan" className="hover:underline">Ketentuan Penggunaan</Link>
          <Link href="/welcome" className="hover:underline">Halaman utama</Link>
        </nav>
      </div>
    </main>
  );
}
