import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight, Bell, BellRing, FileText, Globe, MessageCircle, Receipt, ScanLine, SlidersHorizontal, Smartphone, Split, TrendingUp,
} from "lucide-react";
import DynaStage from "@/components/DynaStage";
import FeedbackForm from "@/components/FeedbackForm";
import ChatDemo from "./ChatDemo";
import TutorialSteps from "./TutorialSteps";
import { AndroidDownload } from "./AndroidDownload";
import styles from "./welcome.module.css";

const dashboardHref = "/login?callbackUrl=%2F";

const strip = [
  { icon: MessageCircle, color: "#4b2a8f", title: "Catat secepat chat", detail: "Bahasa sehari-hari lewat Dyna AI." },
  { icon: ScanLine, color: "#17aeb4", title: "Foto struk, cek dulu", detail: "Periksa sebelum disimpan." },
  { icon: BellRing, color: "#f59a2a", title: "Notifikasi di HP", detail: "Catatan, pengingat, dan pengumuman." },
];

const features = [
  {
    icon: Receipt,
    color: "#17aeb4",
    title: "Dompet & ringkasan",
    description: "Total kekayaan, pemasukan, dan pengeluaran hari ini, minggu ini, bulan ini, atau semua catatan.",
  },
  {
    icon: TrendingUp,
    color: "#4b2a8f",
    title: "Tabungan & target",
    description: "Atur beberapa tujuan, ikuti saran setoran harian, lalu setor atau tarik kapan saja.",
  },
  {
    icon: SlidersHorizontal,
    color: "#f59a2a",
    title: "Budget dengan peringatan",
    description: "Pasang batas harian atau per kategori. TaQue memberi tahu sebelum batasnya terlewati.",
  },
  {
    icon: Split,
    color: "#f26b4f",
    title: "Kredit & split bill",
    description: "Catat utang dan piutang, bagi tagihan bersama teman, dan dapat pengingat jatuh tempo.",
  },
  {
    icon: Bell,
    color: "#17aeb4",
    title: "Notifikasi & pengumuman",
    description: "Setiap catatan, setoran, pembayaran, dan kabar dari Admin TaQue terkumpul di satu tab dan muncul di HP.",
  },
  {
    icon: FileText,
    color: "#26135c",
    title: "Laporan PDF",
    description: "Unduh ringkasan, kategori, dan riwayat transaksi untuk disimpan atau dibagikan.",
  },
];

const channels = [
  {
    icon: Smartphone,
    title: "Aplikasi Android",
    lead: "Paling lengkap untuk dipakai sehari-hari.",
    items: ["Notifikasi dan pengingat langsung di HP", "Widget saldo dan target di layar utama", "Scan struk dengan kamera", "Alarm pengingat bila belum mencatat hari ini"],
    tone: "app",
    color: "#f59a2a",
  },
  {
    icon: Globe,
    title: "Web TaQue",
    lead: "Ruang lega untuk melihat detail dan merencanakan.",
    items: ["Analisis dan riwayat transaksi", "Kelola split bill, cicilan, dan target", "Unduh laporan PDF", "Tab Notifikasi yang sama dengan aplikasi"],
    tone: "web",
    color: "#26135c",
  },
  {
    icon: MessageCircle,
    title: "Bot WhatsApp",
    lead: "Jalan pintas untuk mencatat dari chat.",
    items: ["Kirim catatan transaksi singkat", "Cek rekap tanpa membuka aplikasi", "Terima pengingat jatuh tempo", "Dapatkan rekap harian pengeluaran"],
    tone: "wa",
    color: "#26135c",
  },
] as const;

const faqs = [
  {
    question: "Apakah TaQue gratis?",
    answer: "Ya. Pencatatan, target tabungan, budget, kredit, notifikasi, dan laporan bisa dipakai tanpa biaya.",
  },
  {
    question: "Kenapa muncul peringatan saat memasang aplikasinya?",
    answer:
      "TaQue belum hadir di Play Store, jadi Android meminta izin memasang dari sumber ini. Unduh hanya dari tombol resmi di halaman ini, lalu izinkan sekali saat diminta.",
  },
  {
    question: "Apakah data di aplikasi, web, dan WhatsApp sama?",
    answer: "Sama. Satu akun dipakai di ketiganya, dan catatan dari mana pun langsung tersinkron.",
  },
  {
    question: "Apakah hasil foto struk langsung mengubah saldo?",
    answer: "Tidak. Kamu memeriksa jumlah dan kategorinya dulu sebelum transaksi disimpan.",
  },
  {
    question: "Bisakah notifikasi diatur?",
    answer: "Bisa. Izin notifikasi diatur dari pengaturan HP, dan pengingat harian bisa dinyalakan atau dimatikan di halaman Profil.",
  },
  {
    question: "Siapa yang bisa melihat data keuanganku?",
    answer: "Hanya kamu. Data dipisahkan per akun, dan masukan yang kamu kirim di halaman ini hanya dibaca tim TaQue.",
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
            <a href="#tutorial">Tutorial</a>
            <a href="#aplikasi">Aplikasi</a>
            <a href="#faq">FAQ</a>
            <a href="#masukan">Masukan</a>
            <Link href="/warque">WarQue</Link>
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
              <i aria-hidden /> Baru: notifikasi & pengumuman langsung ke HP
            </span>
            <h1>
              Catat & kelola tabungan <em>lebih pintar.</em>
            </h1>
            <p className={styles.lede}>
              Catat lewat chat Dyna, foto struk, atau input manual. Pantau tabungan, budget, dan tagihan di aplikasi Android
              maupun web, lalu terima notifikasinya langsung di HP.
            </p>
            <div className={styles.cta}>
              <Suspense fallback={null}>
                <AndroidDownload tone="hero" label="Unduh aplikasi Android" />
              </Suspense>
              <Link href="/register" className={`${styles.btn} ${styles.btnGhost}`}>
                Pakai versi web <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
            <p className={styles.signin}>
              Sudah punya akun? <Link href={dashboardHref}>Masuk di sini</Link>
            </p>
            <div className={styles.trust}>
              <span>Gratis</span>
              <span>Data terpisah per akun</span>
              <span>Konfirmasi sebelum mencatat</span>
            </div>
          </div>

          <div className={styles.stage}>
            <DynaStage
              model="celengan"
              className={styles.robotWrap}
              bubbleClassName={styles.bubble}
              robotClassName={styles.robot}
              hint="Ketuk Dyna untuk tips · geser untuk memutar"
              hintClassName={styles.hint}
            />
            <div className={styles.toast} aria-hidden>
              <Image src="/taque-mark.png" alt="" width={36} height={36} />
              <span>
                <b>Pengeluaran Rp 15.000 tercatat</b>
                <small>Makan · Bakso · lewat Dyna</small>
              </span>
            </div>
            <div className={styles.phone} aria-hidden>
              <div className={styles.phoneTop}>
                <span>Halo, Rani 👋</span>
                <span className={styles.phoneBell}>
                  <Bell size={13} />
                  <i>2</i>
                </span>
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
                <div className={styles.u}>beli bakso 15rb</div>
                <div className={styles.r}>
                  Pengeluaran <b>Rp 15.000</b> · Makan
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

      <section id="tutorial" className={`${styles.band} ${styles.soft}`} style={{ scrollMarginTop: 72 }}>
        <div className={styles.inner}>
          <span className={styles.eyebrow}>Tutorial singkat</span>
          <h2>Mulai pakai TaQue dalam enam langkah.</h2>
          <p className={styles.lede}>Dari mengunduh aplikasi sampai menerima notifikasi pertama. Ikuti langkahnya satu per satu.</p>
          <TutorialSteps
            download={
              <Suspense fallback={null}>
                <AndroidDownload tone="deep" />
              </Suspense>
            }
          />
        </div>
      </section>

      <section id="fitur" className={styles.band} style={{ scrollMarginTop: 72 }}>
        <div className={styles.inner}>
          <span className={styles.eyebrow}>Semua terhubung</span>
          <h2>Biar catatan uangmu nggak tercecer.</h2>
          <p className={styles.lede}>Transaksi harian, tagihan, budget, dan tujuan tabungan tersimpan di tempat yang sama.</p>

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

      <section id="aplikasi" className={`${styles.band} ${styles.soft}`} style={{ scrollMarginTop: 72 }}>
        <div className={styles.inner}>
          <span className={styles.eyebrow}>Satu akun, tiga cara</span>
          <h2>Pakai di HP, di laptop, atau lewat WhatsApp.</h2>
          <p className={styles.lede}>Datanya sama di mana pun. Catat dari satu tempat, lihat hasilnya di tempat lain.</p>
          <div className={styles.three}>
            {channels.map(({ icon: Icon, title, lead, items, tone, color }) => (
              <div key={title} className={`${styles.pane} ${tone === "app" ? styles.paneApp : tone === "web" ? styles.paneWeb : styles.paneWa}`}>
                <div className={styles.paneHead}>
                  <span className={styles.hexIcon} style={{ background: color, color: tone === "app" ? "#2b1600" : "#fff" }}>
                    <Icon size={22} aria-hidden />
                  </span>
                  <h3>{title}</h3>
                </div>
                <p>{lead}</p>
                <ul>
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.band}>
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
              Ceritakan pengalamanmu memakai TaQue. Kiriman ini hanya dibaca tim TaQue, tidak tampil di halaman publik.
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
            <Suspense fallback={null}>
              <AndroidDownload tone="deep" />
            </Suspense>
            <Link href="/register" className={`${styles.btn} ${styles.btnDeep}`}>
              Buat akun gratis <ArrowRight size={18} aria-hidden />
            </Link>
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
            <Link href="/warque">WarQue, untuk warung</Link>
          </nav>
          <p>© TaQue · Catat, menabung, dan pantau bareng Dyna</p>
        </div>
      </footer>
    </main>
  );
}
