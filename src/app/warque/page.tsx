import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import styles from "./warque.module.css";

// The files nginx serves from the server's downloads folder, outside this repository.
const APKS = [
  {
    href: "/downloads/warque-1.3.apk",
    version: "1.3",
    size: "37 MB",
    title: "Suara diunduh belakangan",
    text: "Ringan dipasang. Suara WarQue belum ikut: unduh sekali dari “Atur suara” (139 MB). Selama belum ada, suara Google yang membacakan. Disarankan.",
  },
  {
    href: "/downloads/warque-1.2.apk",
    version: "1.2",
    size: "175 MB",
    title: "Suara sudah di dalam",
    text: "Sepuluh suara WarQue langsung ada tanpa unduhan tambahan. Cocok untuk HP yang jarang kena internet. Suara WarQue butuh HP 64-bit.",
  },
];

export const metadata: Metadata = {
  title: "WarQue — Pembayaran QRIS warung, langsung terdengar",
  description: "Aplikasi Android untuk warung: nominal QRIS yang masuk dibacakan, dicatat, dan bisa dibuat laporan PDF.",
  icons: { icon: "/warque/ikon.png" },
  openGraph: {
    title: "WarQue",
    description: "QRIS masuk, HP warungmu langsung bilang berapa.",
    images: [{ url: "https://taque.my.id/warque/banner.png", width: 2048, height: 1000 }],
  },
};

const features = [
  { title: "Nominal dibacakan", text: "Setiap pembayaran QRIS masuk, HP langsung menyebut nominalnya. Tidak perlu buka HP." },
  { title: "Tercatat sendiri", text: "Total hari ini, jumlah pembayaran, dan jamnya langsung tersusun tanpa rekap manual." },
  { title: "Pilih yang bicara", text: "Sepuluh suara WarQue dan suara Google. Kalimat, kecepatan, dan nadanya bisa diubah." },
  { title: "Laporan PDF", text: "Untuk hari ini, bulan ini, atau rentang tanggal, lalu kirim lewat WhatsApp." },
];

const shots = [
  { file: "1-pendapatan.png", height: 1920, width: 1080, caption: "Pendapatan hari ini" },
  { file: "2-atur-suara.png", height: 1920, width: 1080, caption: "Atur suara" },
  { file: "3-unduh-suara.png", height: 1920, width: 1080, caption: "Unduh suara" },
  { file: "4-buat-pdf.png", height: 1920, width: 1080, caption: "Buat PDF" },
  { file: "5-laporan-pdf.png", height: 1684, width: 1190, caption: "Laporan PDF" },
  { file: "6-mode-gelap.png", height: 1920, width: 1080, caption: "Mode gelap" },
];

const steps = [
  "Pasang di HP yang menerima notifikasi pembayaran QRIS (aplikasi GoPay atau GoPay Merchant).",
  "Unduh APK, buka, lalu izinkan pemasangan dari sumber ini saat Android bertanya.",
  "Android 13 ke atas: buka Info aplikasi WarQue, ketuk menu titik tiga, pilih “Izinkan setelan terbatas”.",
  "Nyalakan “Akses notifikasi” untuk WarQue, dan izinkan WarQue bebas dari penghemat baterai.",
  "Buka “Atur suara”, pilih yang bicara, lalu ketuk “Dengarkan” dan naikkan volume media.",
];

const faqs = [
  { q: "Bisa dipakai untuk bank atau dompet lain?", a: "Belum. WarQue hanya membaca notifikasi QRIS dari GoPay dan GoPay Merchant." },
  { q: "Apakah nama pengirim ikut dibacakan?", a: "Hanya kalau notifikasinya menyebut nama bank atau e-wallet. Umumnya notifikasi GoPay hanya berisi nominal." },
  { q: "Apakah butuh internet?", a: "Catatan dan laporan tersimpan di HP. Sepuluh suara WarQue bicara tanpa internet: sudah ada di versi 1.2, atau diunduh sekali di versi 1.3." },
  { q: "Data pembayarannya dikirim ke mana?", a: "Tidak dikirim ke server mana pun. Catatannya hanya ada di HP kamu, jadi ikut terhapus kalau aplikasinya dihapus." },
];

// Amounts for the example of the app's default sentence.
const SAID = ["lima belas ribu", "dua puluh lima ribu", "seratus ribu"];

function Announcement() {
  return (
    <div className={styles.said}>
      <span className={styles.wave} aria-hidden>
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <p data-says>
        {SAID.map((amount, index) => (
          <span key={amount} aria-hidden={index > 0}>
            “WarQue. QRIS masuk, {amount} rupiah.”
          </span>
        ))}
      </p>
    </div>
  );
}

function Downloads() {
  return (
    <div className={styles.downloads}>
      {APKS.map(({ href, version, size, title, text }) => (
        <div key={version} className={styles.choice}>
          <h3>{title}</h3>
          <p>{text}</p>
          <a href={href} download className={styles.download}>
            <Download size={20} aria-hidden /> Unduh WarQue {version} · {size}
          </a>
        </div>
      ))}
    </div>
  );
}

export default function WarquePage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Image src="/warque/logo.png" alt="WarQue" width={2000} height={640} priority unoptimized className={styles.logo} />
        <Link href="/welcome">Ke TaQue</Link>
      </header>

      <section className={`${styles.inner} ${styles.hero}`}>
        <Image
          src="/warque/banner.png"
          alt="WarQue mengucapkan: QRIS masuk, lima belas ribu rupiah"
          width={2048}
          height={1000}
          priority
          unoptimized
          className={styles.banner}
        />
        <h1>QRIS masuk, warungmu langsung dengar.</h1>
        <Announcement />
        <p className={styles.lede}>Aplikasi Android untuk warung. Pembayaran dibacakan, dicatat, dan direkap dari HP yang sudah kamu pakai.</p>
        <Downloads />
        <p className={styles.meta}>Android 8 ke atas · Gratis · Versi 1.2 tidak bisa dipasang menimpa 1.3</p>
      </section>

      <section className={styles.inner}>
        <ul className={styles.features}>
          {features.map(({ title, text }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.inner}>
        <h2>Tampilannya</h2>
        <p className={styles.lede}>Ketuk gambar untuk melihat ukuran penuh. Angka di dalamnya hanya contoh.</p>
        <div className={styles.shots}>
          {shots.map(({ file, width, height, caption }) => (
            <figure key={file}>
              <a href={`/warque/${file}`} target="_blank" rel="noreferrer">
                <Image src={`/warque/${file}`} alt={caption} width={width} height={height} unoptimized />
              </a>
              <figcaption>{caption}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className={`${styles.inner} ${styles.columns}`}>
        <div>
          <h2>Cara pasang</h2>
          <ol className={styles.steps}>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <div>
          <h2>Pertanyaan</h2>
          {faqs.map(({ q, a }) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className={styles.footer}>
        <p>WarQue dibuat oleh tim TaQue. Tidak berafiliasi dengan GoPay atau Gojek.</p>
      </footer>
    </main>
  );
}
