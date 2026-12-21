import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type Props = {
  title: string;
  description: string;
  sections: { title: string; paragraphs: string[] }[];
};

export default function LegalInfoPage({ title, description, sections }: Props) {
  return (
    <main className="min-h-screen bg-[#f6f3fd] text-[#1f1240] dark:bg-[#140b30] dark:text-white">
      <header className="relative overflow-hidden bg-[#26135c] px-4 pb-24 pt-6 text-white sm:px-6 lg:px-8" style={{ backgroundImage: "var(--hex-pattern)" }}>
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
        </div>
      </header>
      <div className="mx-auto -mt-14 max-w-3xl px-4 pb-16 sm:px-6 lg:px-0">
        <article className="relative rounded-[28px] border border-[#ece6f8] bg-white p-6 shadow-xl shadow-[#26135c]/10 sm:p-10 dark:border-[#33265f] dark:bg-[#1d1242]">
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
          <p className="mt-10 border-t border-[#ece6f8] pt-5 text-xs leading-5 text-[#6a5f8a] dark:border-[#33265f] dark:text-[#b8acd9]">
            Detail layanan bisa berbeda mengikuti pengaturan yang dipakai pengelola TaQue. Jika ada pertanyaan, hubungi pengelola aplikasi.
          </p>
        </article>
      </div>
    </main>
  );
}
