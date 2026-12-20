import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bot,
  Check,
  CreditCard,
  FileText,
  MessageCircle,
  PiggyBank,
  ScanLine,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import FeedbackForm from "@/components/FeedbackForm";
import DynaRobot3D from "@/components/DynaRobot3D";

const valueProps = [
  {
    icon: MessageCircle,
    title: "Catat secepat chat",
    description: "Tulis transaksi dengan bahasa sehari-hari lewat Dyna AI, atau isi form manual saat butuh detail lebih lengkap.",
    tone: "bg-violet-100 text-violet-700",
  },
  {
    icon: ScanLine,
    title: "Foto struk, cek catatannya",
    description: "Foto struk, periksa jumlah dan kategori yang terbaca, lalu simpan kalau sudah benar.",
    tone: "bg-teal-100 text-teal-700",
  },
  {
    icon: Bell,
    title: "Ingat jatuh tempo",
    description: "Kelola utang, piutang, split bill, dan cicilan dengan pengingat melalui Bot WhatsApp.",
    tone: "bg-amber-100 text-amber-700",
  },
];

const features = [
  {
    icon: Wallet,
    title: "Dompet & ringkasan",
    description: "Lihat pemasukan dan pengeluaran hari ini, minggu ini, bulan ini, atau semua catatan. Transaksi baru ditandai agar mudah ditemukan.",
    tag: "Pemasukan · Pengeluaran",
  },
  {
    icon: PiggyBank,
    title: "Tabungan & target",
    description: "Atur beberapa tujuan, lihat saran jumlah tabungan harian, dan setor atau tarik uang dengan cepat.",
    tag: "Target · Progress · MAX",
  },
  {
    icon: CreditCard,
    title: "Kredit & split bill",
    description: "Catat utang dan piutang, bagi tagihan bersama teman, lalu pantau sisa pembayaran dan tanggal jatuh tempo.",
    tag: "Utang · Piutang · Cicilan",
  },
  {
    icon: FileText,
    title: "Laporan PDF multi-halaman",
    description: "Unduh ringkasan pemasukan, pengeluaran, kategori, dan riwayat transaksi untuk disimpan atau dibagikan.",
    tag: "Ringkasan · Grafik · Riwayat",
  },
  {
    icon: Bot,
    title: "Dyna AI & Bot WhatsApp",
    description: "Catat transaksi lewat chat, cek ringkasan pengeluaran, dan terima pengingat tanpa membuka dashboard.",
    tag: "Chat · Rekap · Pengingat",
  },
];

const steps = [
  {
    number: "01",
    title: "Buka dan cek saldo",
    description: "Buka dashboard untuk melihat saldo, tabungan, dan tagihan yang sebentar lagi jatuh tempo.",
  },
  {
    number: "02",
    title: "Catat dengan gaya kamu",
    description: "Gunakan Dyna AI, scan struk OCR, atau input manual. Periksa dan konfirmasi nominalnya.",
  },
  {
    number: "03",
    title: "Pantau target dan rekap",
    description: "Pantau perkembangan tabungan dan cek rekap harian saat kamu membutuhkannya.",
  },
];

const faqs = [
  {
    question: "Apakah hasil Scan Struk OCR langsung mengubah saldo?",
    answer: "Tidak. Kamu bisa memeriksa jumlah dan kategorinya dulu sebelum menyimpan transaksi.",
  },
  {
    question: "Apakah data lama di aplikasi TaQue tetap relevan?",
    answer: "Ya. Dompet, tabungan, utang/piutang, dan riwayat tetap tersedia di TaQue Web.",
  },
  {
    question: "Bagaimana keamanan API key dan webhook?",
    answer: "Kunci akses integrasi disimpan di server, bukan ditampilkan di browser.",
  },
];

const dashboardHref = "/login?callbackUrl=%2F";

export default function WelcomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#fbfaff] text-slate-950">
      <header className="glass-panel sticky top-0 z-30 border-b border-violet-100/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          <Link href="/welcome" aria-label="TaQue, halaman sambutan" className="flex shrink-0 items-center gap-2">
            <Image src="/taque-logo.png" alt="Logo TaQue" width={60} height={60} priority className="size-12 object-contain" />
            <span className="hidden text-lg font-black tracking-tight sm:block">TaQue</span>
          </Link>
          <nav aria-label="Navigasi landing page" className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <Link href="#fitur" className="transition hover:text-violet-800">Fitur</Link>
            <Link href="#cara-kerja" className="transition hover:text-violet-800">Cara kerja</Link>
            <Link href="#web-dan-wa" className="transition hover:text-violet-800">Web & WhatsApp</Link>
            <Link href="#faq" className="transition hover:text-violet-800">FAQ</Link>
            <Link href="#masukan" className="transition hover:text-violet-800">Masukan</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link href={dashboardHref} className="hidden rounded-xl px-3 py-2 text-sm font-bold text-violet-900 transition hover:bg-violet-50 sm:inline-flex">
              Masuk
            </Link>
            <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-violet-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-violet-800">
              Buat akun <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative isolate">
        <div aria-hidden className="absolute -left-40 top-12 -z-10 size-[30rem] rounded-full bg-violet-200/50 blur-3xl" />
        <div aria-hidden className="absolute -right-36 top-28 -z-10 size-[28rem] rounded-full bg-teal-200/40 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:pb-28">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/80 px-3.5 py-2 text-xs font-bold text-violet-900 shadow-sm sm:text-sm">
              <span className="size-2 rounded-full bg-teal-500" />
              Web Keuangan Pribadi <span className="text-violet-300">•</span> Terhubung ke Bot WA & Dyna AI
            </div>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-5xl">
              Catat pengeluaran, atur tabungan, dan pantau tagihan <span className="bg-gradient-to-r from-violet-900 via-violet-700 to-teal-600 bg-clip-text text-transparent">tanpa ribet.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Catat transaksi sendiri, lewat chat Dyna, atau dari foto struk. Pantau tabungan dan tagihan di satu tempat, lalu terima pengingat lewat WhatsApp.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={dashboardHref} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-violet-900 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-violet-950/20 transition hover:-translate-y-0.5 hover:bg-violet-800">
                Masuk ke Dashboard <ArrowRight size={17} />
              </Link>
              <Link href="#cara-kerja" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-6 py-3.5 text-sm font-extrabold text-violet-950 transition hover:bg-violet-50">
                Lihat Cara Kerja <ArrowDownRight size={17} />
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-500 sm:text-sm">
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-teal-600" /> Data terpisah per akun</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-teal-600" /> Konfirmasi sebelum mencatat</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[570px]">
            <div aria-hidden className="absolute -inset-5 rounded-[2.5rem] bg-gradient-to-br from-violet-300/50 via-white/20 to-teal-300/50 blur-2xl" />
            <div className="glass-panel glass-tint-brand relative rounded-[2rem] border border-white/70 bg-gradient-to-br from-violet-950 via-[#352051] to-teal-900 p-3 shadow-2xl shadow-violet-950/20 sm:p-4">
              <div className="flex items-center justify-between rounded-t-2xl px-3 pb-3 pt-2 text-white">
                <div className="flex items-center gap-2">
                  <Image src="/taque-logo.png" alt="" width={36} height={36} className="size-8 object-contain" />
                  <span className="text-sm font-bold">Ringkasan keuangan</span>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/80">CONTOH</span>
              </div>
              <div className="glass-panel glass-tint-violet space-y-3 rounded-2xl bg-[#f7f5fb] p-3 sm:p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white p-3.5 shadow-sm sm:p-4">
                    <p className="text-[11px] font-semibold text-slate-500">Total kekayaan</p>
                    <p className="mt-2 whitespace-nowrap text-base font-black tracking-tight text-slate-900 sm:text-lg">Rp 8.450.000</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-teal-700"><ArrowUpRight size={13} /> Ringkasan akun</span>
                  </div>
                  <div className="rounded-2xl bg-white p-3.5 shadow-sm sm:p-4">
                    <p className="text-[11px] font-semibold text-slate-500">Pengeluaran bulan ini</p>
                    <p className="mt-2 whitespace-nowrap text-base font-black tracking-tight text-slate-900 sm:text-lg">Rp 1.275.000</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-amber-700"><ArrowDownRight size={13} /> Pantau arus uang</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-white p-3.5 shadow-sm sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-9 place-items-center rounded-xl bg-amber-100 text-amber-700"><PiggyBank size={19} /></span>
                      <div><p className="text-xs font-bold text-slate-900">Target Celengan</p><p className="text-[10px] text-slate-500">Dana darurat</p></div>
                    </div>
                    <span className="text-xs font-extrabold text-violet-800">68%</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100"><div className="h-full w-[68%] rounded-full bg-gradient-to-r from-violet-700 to-teal-500" /></div>
                  <div className="mt-2 flex justify-between text-[10px] font-semibold text-slate-500"><span>Rp 3.400.000 terkumpul</span><span>Target Rp 5.000.000</span></div>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white p-3.5 shadow-sm sm:p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-100 text-violet-800"><DynaRobot3D className="h-14 w-11" label="Dyna, robot asisten keuangan" /></span>
                    <div><p className="text-xs font-bold text-slate-900">Dyna AI</p><p className="text-[10px] text-slate-500">Contoh catatan lewat chat</p></div>
                  </div>
                  <div className="ml-auto mt-3 max-w-[90%] rounded-2xl rounded-tr-sm bg-violet-900 px-3.5 py-2.5 text-xs font-semibold text-white">“tgl 8 beli baso 15k”</div>
                  <div className="mt-2 flex max-w-[90%] items-center gap-2 rounded-2xl rounded-tl-sm bg-teal-50 px-3.5 py-2.5 text-xs text-teal-950">
                    <Check size={14} className="shrink-0 text-teal-700" />
                    <span>Pengeluaran <b>Rp 15.000</b> · Makanan</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-1.5 py-3 text-[10px] font-semibold tracking-wide text-white/60"><span className="size-1.5 rounded-full bg-teal-300" /> CONTOH TAMPILAN TAQUE</div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-violet-100 bg-white/80">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-8 sm:px-6 md:grid-cols-3 lg:px-8">
          {valueProps.map(({ icon: Icon, title, description, tone }) => (
            <article key={title} className="flex gap-4 rounded-2xl p-4 sm:p-5">
              <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tone}`}><Icon size={21} /></span>
              <div><h2 className="font-extrabold text-slate-950">{title}</h2><p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section id="fitur" className="scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-[.2em] text-teal-700">Semua terhubung</span>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Biar catatan uangmu nggak tercecer.</h2>
            <p className="mt-4 leading-7 text-slate-600">Transaksi harian, tagihan, dan tujuan tabungan tersimpan di tempat yang sama.</p>
          </div>
          <div className="mt-11 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {features.map(({ icon: Icon, title, description, tag }, index) => (
              <article key={title} className={`rounded-3xl border border-violet-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg hover:shadow-violet-950/5 ${index === 0 ? "xl:col-span-2" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-100 to-teal-50 text-violet-900"><Icon size={23} /></span>
                  <span className="rounded-full bg-slate-50 px-3 py-1.5 text-[10px] font-bold text-slate-500">{tag}</span>
                </div>
                <h3 className="mt-5 text-lg font-extrabold text-slate-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="scroll-mt-24 bg-violet-950 px-4 py-20 text-white sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <span className="text-xs font-extrabold uppercase tracking-[.2em] text-teal-300">Mulai dengan sederhana</span>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Tiga langkah menuju keuangan yang lebih tertata.</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map(({ number, title, description }) => (
              <article key={number} className="rounded-3xl border border-white/10 bg-white/[.06] p-6">
                <span className="text-sm font-black tracking-widest text-teal-300">{number}</span>
                <h3 className="mt-5 text-lg font-extrabold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-violet-100/75">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="web-dan-wa" className="scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-[.2em] text-violet-800">Pilih cara yang pas</span>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Kelola lewat web, catat cepat lewat WhatsApp.</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <article className="rounded-3xl border border-violet-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-violet-100 text-violet-900"><Wallet size={21} /></span><h3 className="text-xl font-black">Web TaQue</h3></div>
              <p className="mt-2 text-sm text-slate-600">Ruang lengkap untuk melihat detail dan mengatur rencana keuangan.</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {["Analisis visual dan riwayat transaksi", "Kelola split bill, cicilan, dan target celengan", "Setor atau tarik tabungan dengan tombol MAX", "Unduh laporan PDF multi-halaman"].map((item) => <li key={item} className="flex gap-2"><Check size={17} className="shrink-0 text-teal-700" />{item}</li>)}
              </ul>
            </article>
            <article className="rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-teal-100 text-teal-800"><MessageCircle size={21} /></span><h3 className="text-xl font-black">Bot WhatsApp</h3></div>
              <p className="mt-2 text-sm text-slate-600">Jalan pintas untuk mencatat dan mendapat pengingat dari chat.</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {["Kirim catatan transaksi singkat", "Cek rekap tanpa membuka dashboard", "Terima pengingat jatuh tempo", "Dapatkan rekap harian pengeluaran"].map((item) => <li key={item} className="flex gap-2"><Check size={17} className="shrink-0 text-teal-700" />{item}</li>)}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 bg-[#f2eef9] px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-[.2em] text-violet-800">FAQ</span>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Pertanyaan yang sering muncul.</h2>
            <p className="mt-4 leading-7 text-slate-600">Butuh jawaban lebih lanjut? Mulai dari dashboard atau hubungi pengelola TaQue.</p>
          </div>
          <div className="space-y-3">
            {faqs.map(({ question, answer }) => (
              <details key={question} className="group rounded-2xl border border-violet-100 bg-white p-5 open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-slate-900">
                  {question}<ArrowRight size={17} className="shrink-0 text-violet-800 transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-3 pr-7 text-sm leading-6 text-slate-600">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="masukan" className="scroll-mt-24 px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl text-center">
          <span className="text-xs font-extrabold uppercase tracking-[.2em] text-teal-700">Kami mau mendengar</span>
          <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Ada masukan atau saran?</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-slate-600">
            Ceritakan pengalamanmu memakai TaQue. Kiriman ini hanya tampil di panel admin, bukan di halaman publik.
          </p>
          <FeedbackForm />
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-violet-950 via-violet-900 to-teal-800 px-6 py-12 text-center text-white sm:px-12 sm:py-16">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white/10 text-teal-200"><ShieldCheck size={24} /></span>
          <h2 className="mx-auto mt-5 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">Mau mulai lebih rapi mengatur uang?</h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/75">Catat satu transaksi dulu. Selebihnya bisa kamu atur pelan-pelan di TaQue.</p>
          <Link href={dashboardHref} className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-extrabold text-violet-950 shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-50">
            Buka Aplikasi TaQue Sekarang <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-violet-100 bg-white px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/welcome" className="flex items-center gap-2">
            <Image src="/taque-logo.png" alt="TaQue" width={48} height={48} className="size-10 object-contain" />
            <span><b className="block text-sm font-black">TaQue</b><span className="text-xs text-slate-500">Tabungan Que · Dyna AI</span></span>
          </Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
            <Link href="/kebijakan-privasi" className="hover:text-violet-800">Kebijakan Privasi</Link>
            <Link href="/ketentuan-penggunaan" className="hover:text-violet-800">Ketentuan Penggunaan</Link>
            <span>Integrasi Dyna AI & Bot WhatsApp</span>
          </div>
          <p className="text-xs text-slate-400">© TaQue</p>
        </div>
      </footer>
    </main>
  );
}
