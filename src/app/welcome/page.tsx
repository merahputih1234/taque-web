import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Bell, FileText, MessageCircle, Receipt, ScanLine, Split, TrendingUp, Wallet } from "lucide-react";
import DynaStage from "@/components/DynaStage";
import FeedbackForm from "@/components/FeedbackForm";
import ChatDemo from "./ChatDemo";
import { AndroidDownload } from "./AndroidDownload";
import styles from "./welcome.module.css";

const dashboardHref = "/login?callbackUrl=%2F";

const strip = [
  { icon: MessageCircle, color: "#4b2a8f", title: "Catat secepat chat", detail: "Bahasa sehari-hari lewat Dyna AI." },
  { icon: ScanLine, color: "#17aeb4", title: "Foto struk, cek dulu", detail: "Periksa sebelum disimpan." },
  { icon: Bell, color: "#f59a2a", title: "Ingat jatuh tempo", detail: "Pengingat lewat Bot WhatsApp." },
];

const features = [
  {
    icon: Receipt,
    color: "#17aeb4",
    title: "Dompet & ringkasan",
    description: "Lihat pemasukan dan pengeluaran hari ini, minggu ini, bulan ini, atau semua catatan.",
  },
  {
    icon: TrendingUp,
    color: "#4b2a8f",
    title: "Tabungan & target",
    description: "Atur beberapa tujuan, lihat saran tabungan harian, lalu setor atau tarik dengan tombol MAX.",
  },
  {
    icon: Split,
    color: "#f26b4f",
    title: "Kredit & split bill",
    description: "Catat utang dan piutang, bagi tagihan bersama teman, dan pantau sisa pembayarannya.",
  },
  {
    icon: Bell,
    color: "#f59a2a",
    title: "Pengingat jatuh tempo",
    description: "Cicilan dan tagihan diingatkan lewat Bot WhatsApp sebelum terlambat.",
  },
  {
    icon: FileText,
    color: "#26135c",
    title: "Laporan PDF multi-halaman",
    description: "Unduh ringkasan, kategori, dan riwayat transaksi untuk disimpan atau dibagikan.",
  },
];

const steps = [
  {
    title: "Buka dan cek saldo",
    description: "Buka dashboard untuk melihat saldo, tabungan, dan tagihan yang sebentar lagi jatuh tempo.",
  },
  {
    title: "Catat dengan gaya kamu",
    description: "Gunakan Dyna AI, scan struk OCR, atau input manual. Periksa dan konfirmasi nominalnya.",
  },
  {
    title: "Pantau target dan rekap",
    description: "Pantau perkembangan tabungan dan cek rekap harian saat kamu membutuhkannya.",
  },
];

const webItems = [
  "Analisis visual dan riwayat transaksi",
  "Kelola split bill, cicilan, dan target celengan",
  "Setor atau tarik tabungan dengan tombol MAX",
  "Unduh laporan PDF multi-halaman",
];

const waItems = [
  "Kirim catatan transaksi singkat",
  "Cek rekap tanpa membuka dashboard",
  "Terima pengingat jatuh tempo",
  "Dapatkan rekap harian pengeluaran",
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
    question: "Siapa yang bisa melihat data keuanganku?",
    answer: "Data dipisahkan per akun. Masukan yang kamu kirim di halaman ini hanya tampil di panel admin.",
  },
  {
    question: "Bagaimana keamanan API key dan webhook?",
    answer: "Kunci akses integrasi disimpan di server, bukan ditampilkan di browser.",
  },
];

function Wordmark() {
  return (
    <b className="taque-wordmark">
      Ta<span>Que</span>
    </b>
  );
}

export default function WelcomePage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/welcome" aria-label="TaQue, halaman sambutan" className={styles.brand}>
            <Image src="/taque-mark.png" alt="" width={88} height={88} priority />
            <Wordmark />
          </Link>
          <nav aria-label="Navigasi halaman sambutan" className={styles.nav}>
            <a href="#fitur">Fitur</a>
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#web-dan-wa">Web & WhatsApp</a>
            <a href="#faq">FAQ</a>
            <a href="#masukan">Masukan</a>
          </nav>
          <div className={styles.headerActions}>
            <Link href={dashboardHref} className={styles.login}>
              Masuk
            </Link>
            <Link href="/register" className={`${styles.btn} ${styles.btnDeep}`}>
              Buat akun
            </Link>
          </div>
        </div>
      </header>

      <section className={`${styles.band} ${styles.hero}`}>
        <div className={`${styles.inner} ${styles.heroGrid}`}>
          <div>
            <span className={styles.pill}>
              <i aria-hidden /> Terhubung ke Bot WhatsApp & Dyna AI
            </span>
            <h1>
              Catat & kelola tabungan <em>lebih pintar.</em>
            </h1>
            <p className={styles.lede}>
              Catat transaksi sendiri, lewat chat Dyna, atau dari foto struk. Pantau tabungan dan tagihan di satu
              tempat, lalu terima pengingat lewat WhatsApp.
            </p>
            <div className={styles.cta}>
              <Link href="/register" className={`${styles.btn} ${styles.btnOrange}`}>
                Mulai menabung sekarang <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href={dashboardHref} className={`${styles.btn} ${styles.btnGhost}`}>
                Masuk ke dashboard
              </Link>
            </div>
            <Suspense fallback={null}>
              <AndroidDownload tone="light" />
            </Suspense>
            <div className={styles.trust}>
              <span>Data terpisah per akun</span>
              <span>Konfirmasi sebelum mencatat</span>
            </div>
          </div>

          <div className={styles.stage}>
            <DynaStage
              className={styles.robotWrap}
              bubbleClassName={styles.bubble}
              robotClassName={styles.robot}
              hint="Ketuk Dyna untuk tips · geser untuk memutar"
              hintClassName={styles.hint}
            />
            <div className={styles.phone} aria-hidden>
              <div className={styles.phoneTop}>
                <span>Halo, Rani 👋</span>
                <Image src="/taque-mark.png" alt="" width={44} height={44} />
              </div>
              <div className={styles.ph}>
                <div className={styles.k}>Total kekayaan</div>
                <div className={styles.v}>Rp 8.450.000</div>
              </div>
              <div className={styles.ph}>
                <div className={styles.k}>Target celengan · Dana darurat</div>
                <div className={styles.bar}>
                  <i />
                </div>
                <div className={styles.k}>68% · Rp 3,4 jt dari 5 jt</div>
              </div>
              <div className={styles.chatMini}>
                <div className={styles.u}>tgl 8 beli baso 15k</div>
                <div className={styles.r}>
                  Pengeluaran <b>Rp 15.000</b> · Makanan
                </div>
              </div>
            </div>
            <p className={styles.example}>Contoh tampilan TaQue</p>
          </div>
        </div>
      </section>

      <section className={styles.strip} aria-label="Keunggulan TaQue">
        <div className={styles.stripGrid}>
          {strip.map(({ icon: Icon, color, title, detail }) => (
            <div key={title} className={styles.stripItem}>
              <span className={styles.hexIcon} style={{ background: color }}>
                <Icon size={22} aria-hidden />
              </span>
              <span>
                {title}
                <small>{detail}</small>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section id="fitur" className={styles.band} style={{ scrollMarginTop: 72 }}>
        <div className={styles.inner}>
          <span className={styles.eyebrow}>Semua terhubung</span>
          <h2>Biar catatan uangmu nggak tercecer.</h2>
          <p className={styles.lede}>Transaksi harian, tagihan, dan tujuan tabungan tersimpan di tempat yang sama.</p>

          <div className={styles.feat}>
            <div className={styles.demo}>
              <h3>Ketik seperti chat biasa</h3>
              <p>Dyna mengubah pesan singkat jadi catatan rapi. Kamu tetap memeriksa sebelum disimpan.</p>
              <ChatDemo />
              <p className={styles.caption}>Contoh percakapan, tidak menyimpan data apa pun.</p>
            </div>
            <div className={styles.list}>
              {features.map(({ icon: Icon, color, title, description }) => (
                <div key={title} className={styles.item}>
                  <span className={styles.hexIcon} style={{ background: color }}>
                    <Icon size={22} aria-hidden />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="cara-kerja" className={`${styles.band} ${styles.soft}`} style={{ scrollMarginTop: 72 }}>
        <div className={styles.inner}>
          <span className={styles.eyebrow}>Mulai dengan sederhana</span>
          <h2>Tiga langkah menuju keuangan yang lebih tertata.</h2>
          <ol className={styles.steps}>
            {steps.map(({ title, description }) => (
              <li key={title} className={styles.step}>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="web-dan-wa" className={styles.band} style={{ scrollMarginTop: 72 }}>
        <div className={styles.inner}>
          <span className={styles.eyebrow}>Pilih cara yang pas</span>
          <h2>Kelola lewat web, catat cepat lewat WhatsApp.</h2>
          <div className={styles.two}>
            <div className={`${styles.pane} ${styles.paneWeb}`}>
              <div className={styles.paneHead}>
                <span className={styles.hexIcon} style={{ background: "#26135c" }}>
                  <Wallet size={22} aria-hidden />
                </span>
                <h3>Web TaQue</h3>
              </div>
              <p>Ruang lengkap untuk melihat detail dan mengatur rencana keuangan.</p>
              <ul>
                {webItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className={`${styles.pane} ${styles.paneWa}`}>
              <div className={styles.paneHead}>
                <span className={styles.hexIcon} style={{ background: "#26135c" }}>
                  <MessageCircle size={22} aria-hidden />
                </span>
                <h3>Bot WhatsApp</h3>
              </div>
              <p>Jalan pintas untuk mencatat dan mendapat pengingat dari chat.</p>
              <ul>
                {waItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.band} ${styles.soft}`}>
        <div className={`${styles.inner} ${styles.split}`}>
          <div id="faq" className={styles.faq} style={{ scrollMarginTop: 96 }}>
            <span className={styles.eyebrow}>FAQ</span>
            <h2>Pertanyaan yang sering muncul.</h2>
            <div style={{ marginTop: 20 }}>
              {faqs.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
          <div id="masukan" style={{ scrollMarginTop: 96 }}>
            <span className={styles.eyebrow}>Kami mau mendengar</span>
            <h2>Ada masukan atau saran?</h2>
            <p className={styles.lede}>
              Ceritakan pengalamanmu memakai TaQue. Kiriman ini hanya tampil di panel admin, bukan di halaman publik.
            </p>
            <FeedbackForm />
          </div>
        </div>
      </section>

      <section className={`${styles.band} ${styles.final}`}>
        <div className={styles.inner}>
          <h2>Mau mulai lebih rapi mengatur uang?</h2>
          <p>Catat satu transaksi dulu. Selebihnya bisa kamu atur pelan-pelan di TaQue bersama Dyna.</p>
          <div className={styles.finalActions}>
            <Link href="/register" className={`${styles.btn} ${styles.btnDeep}`}>
              Buat akun gratis <ArrowRight size={18} aria-hidden />
            </Link>
            <Suspense fallback={null}>
              <AndroidDownload tone="deep" />
            </Suspense>
          </div>
        </div>
      </section>

      <footer className={`${styles.band} ${styles.footer}`}>
        <div className={`${styles.inner} ${styles.footerInner}`}>
          <Link href="/welcome" className={styles.footerLogo} aria-label="TaQue, halaman sambutan">
            <Image src="/taque-mark.png" alt="" width={112} height={112} />
            <span>
              <Wordmark />
              <small>Tabungan Que</small>
            </span>
          </Link>
          <nav aria-label="Tautan kebijakan">
            <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>
            <Link href="/ketentuan-penggunaan">Ketentuan Penggunaan</Link>
            <a href="#masukan">Kirim masukan</a>
          </nav>
          <p>© TaQue · Integrasi Dyna AI & Bot WhatsApp</p>
        </div>
      </footer>
    </main>
  );
}
