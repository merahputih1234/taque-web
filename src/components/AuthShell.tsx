import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import DynaStage from "@/components/DynaStage";

type AuthShellProps = {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
};

/** Tata letak halaman masuk/daftar: panel ungu dengan Dyna 3D di kiri, formulir di kanan. */
export default function AuthShell({ eyebrow = "TaQue · Tabungan Que", title, description, children, footer }: AuthShellProps) {
  return (
    <main className="auth-shell">
      <section className="auth-hero" aria-label="Kenalan dengan Dyna">
        <Link href="/welcome" className="relative z-[1] flex w-max items-center gap-2.5 rounded-2xl bg-white px-3 py-2 shadow-lg shadow-black/25">
          <Image src="/taque-mark.png" alt="" width={160} height={160} className="h-9 w-9 object-contain" />
          <span className="taque-wordmark text-xl !text-[#26135c]">Ta<span>Que</span></span>
        </Link>
        <div className="relative z-[1] mt-10 max-w-lg">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-[#e6defb]">
            <i className="size-2 rounded-full bg-[#5fe3e6]" /> Terhubung ke Bot WhatsApp &amp; Dyna AI
          </p>
          <h2 className="mt-5 text-4xl font-extrabold leading-[1.08] xl:text-5xl">Catat &amp; kelola tabungan lebih pintar.</h2>
          <p className="mt-4 text-lg leading-relaxed text-[#d4c9f3]">Catat lewat chat Dyna, foto struk, atau input manual. Semua tersimpan rapi di satu tempat.</p>
        </div>
        <DynaStage
          className="relative z-[1] mt-auto flex flex-col pt-8"
          bubbleClassName="auth-bubble animate-[panel-enter_.3s_ease-out]"
          robotClassName="auth-robot"
          hint="Ketuk Dyna untuk tips · geser untuk memutar"
          hintClassName="text-center text-sm font-semibold text-[#cfc3f0]"
        />
      </section>

      <div className="auth-panel">
        <section className="w-full max-w-md rounded-[28px] border bg-white p-7 dark:bg-slate-900 sm:p-9">
          <div className="mb-6 flex items-center gap-3">
            <span className="hex-badge h-14 w-[3.25rem] shrink-0 bg-[#f4f0fd] dark:bg-white">
              <Image src="/taque-mark.png" alt="Logo TaQue" width={160} height={160} priority className="h-9 w-9 object-contain" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.18em] text-[#0f777d] dark:text-[#5fe3e6]">{eyebrow}</p>
              <h1 className="mt-0.5 text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">{title}</h1>
            </div>
          </div>
          {description && <div className="mb-6 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</div>}
          {children}
          {footer}
        </section>
      </div>
    </main>
  );
}
