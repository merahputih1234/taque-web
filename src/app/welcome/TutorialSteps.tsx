"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, Download, ShieldCheck } from "lucide-react";
import styles from "./welcome.module.css";

type Visual = "download" | "install" | { src: string; alt: string };
type Step = { title: string; short: string; description: string; tips: string[]; visual: Visual };

const steps: Step[] = [
  {
    title: "Unduh aplikasinya",
    short: "File APK resmi dari situs TaQue",
    description: "Buka taque.my.id dari HP Android, lalu ketuk tombol Unduh untuk Android. Tunggu sampai unduhan selesai.",
    tips: ["Unduh hanya dari tombol resmi di situs ini.", "Ukurannya kecil dan bisa diunduh lewat data seluler."],
    visual: "download",
  },
  {
    title: "Pasang di HP",
    short: "Izinkan sekali, lalu instal",
    description: "Buka file yang sudah diunduh. Bila Android meminta izin memasang dari sumber ini, izinkan sekali, lalu ketuk Instal.",
    tips: ["Peringatan ini wajar untuk aplikasi di luar Play Store.", "Pembaruan berikutnya cukup dipasang di atas versi lama."],
    visual: "install",
  },
  {
    title: "Masuk atau daftar",
    short: "Pakai akun Google atau email",
    description: "Buka TaQue, lalu masuk dengan akun Google atau email. Akun yang sama juga dipakai di web dan Bot WhatsApp.",
    tips: ["Isi kuesioner singkat agar Dyna mengenal kebiasaan keuanganmu.", "Izinkan notifikasi supaya pengingat bisa sampai ke HP."],
    visual: { src: "/tutorial/masuk.webp", alt: "Layar masuk aplikasi TaQue" },
  },
  {
    title: "Catat transaksi pertama",
    short: "Ketik seperti chat ke Dyna",
    description: "Buka tab Chat, lalu ketik misalnya “beli bakso 15rb”. Dyna menyiapkan catatannya, kamu tinggal memeriksa dan menyimpan.",
    tips: ["Bisa juga lewat foto struk atau tombol tambah di Dompet.", "Tidak ada yang tersimpan sebelum kamu setuju."],
    visual: { src: "/tutorial/catat.webp", alt: "Chat Dyna mencatat pengeluaran" },
  },
  {
    title: "Pantau dompet & target",
    short: "Saldo, tabungan, dan budget",
    description: "Dompet menampilkan total kekayaan dan ringkasan pemasukan serta pengeluaran. Buat target tabungan dan batas budget di tab masing-masing.",
    tips: ["Setor ke target langsung dari saldo dompet atau aset.", "Budget memberi peringatan sebelum batas terlewati."],
    visual: { src: "/tutorial/dompet.webp", alt: "Dompet di aplikasi TaQue" },
  },
  {
    title: "Terima notifikasi",
    short: "Catatan, pengingat, dan pengumuman",
    description: "Tab Notif mengumpulkan catatan pemasukan dan pengeluaran, setoran tabungan, kredit, target, serta pengumuman Admin TaQue. Semuanya juga muncul di HP.",
    tips: ["Pasang widget TaQue di layar utama untuk melihat saldo sekilas.", "Pengingat harian bisa diatur di halaman Profil."],
    visual: { src: "/tutorial/notifikasi.webp", alt: "Tab Notifikasi di aplikasi TaQue" },
  },
];

function DownloadMock() {
  return (
    <div className={styles.mockScreen}>
      <div className={styles.mockUrl}>taque.my.id</div>
      <div className={styles.mockHero}>
        <Image src="/taque-mark.png" alt="" width={56} height={56} />
        <b>TaQue</b>
        <span>Catat & kelola tabungan lebih pintar.</span>
        <span className={styles.mockButton}>
          <Download size={14} aria-hidden /> Unduh untuk Android
        </span>
      </div>
      <div className={styles.mockToast}>
        <Download size={14} aria-hidden />
        <span>
          <b>taque.apk</b>
          <small>Unduhan selesai · Buka</small>
        </span>
      </div>
    </div>
  );
}

function InstallMock() {
  return (
    <div className={`${styles.mockScreen} ${styles.mockDim}`}>
      <div className={styles.mockDialog}>
        <Image src="/taque-mark.png" alt="" width={44} height={44} />
        <b>TaQue</b>
        <span>Instal aplikasi ini?</span>
        <div className={styles.mockAllow}>
          <ShieldCheck size={14} aria-hidden /> Izinkan dari sumber ini
          <i aria-hidden />
        </div>
        <div className={styles.mockActions}>
          <span>Batal</span>
          <span className={styles.mockPrimary}>Instal</span>
        </div>
      </div>
    </div>
  );
}

export default function TutorialSteps({ download }: { download?: ReactNode }) {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);
  const step = steps[active];

  // Di layar sempit deretan langkah bisa digeser: bawa langkah aktif ke dalam pandangan tanpa menggulir halaman.
  useEffect(() => {
    const list = listRef.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (!list || !item || list.scrollWidth <= list.clientWidth) return;
    const inset = parseFloat(getComputedStyle(list).paddingLeft) || 0;
    const left = list.scrollLeft + item.getBoundingClientRect().left - list.getBoundingClientRect().left - inset;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  return (
    <div className={styles.tutorial}>
      <ol ref={listRef} className={styles.tutorialList} aria-label="Langkah tutorial">
        {steps.map((item, index) => (
          <li key={item.title}>
            <button
              type="button"
              onClick={() => setActive(index)}
              aria-current={index === active ? "step" : undefined}
              className={`${styles.tutorialTab} ${index === active ? styles.tutorialTabActive : ""}`}
            >
              <span className={styles.tutorialNumber}>{index < active ? <Check size={16} aria-hidden /> : index + 1}</span>
              <span>
                <b>{item.title}</b>
                <small>{item.short}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className={styles.tutorialStage}>
        <div className={styles.tutorialPhone} aria-hidden={typeof step.visual === "string"}>
          {step.visual === "download" ? (
            <DownloadMock />
          ) : step.visual === "install" ? (
            <InstallMock />
          ) : (
            <Image key={step.visual.src} src={step.visual.src} alt={step.visual.alt} fill sizes="(max-width: 760px) 70vw, 300px" className={styles.tutorialShot} />
          )}
        </div>

        <div className={styles.tutorialText} aria-live="polite">
          <span className={styles.tutorialCount}>Langkah {active + 1} dari {steps.length}</span>
          <h3>{step.title}</h3>
          <p>{step.description}</p>
          <ul>
            {step.tips.map((tip) => <li key={tip}>{tip}</li>)}
          </ul>
          {active === 0 && download && <div className={styles.tutorialDownload}>{download}</div>}
          <div className={styles.tutorialNav}>
            <button type="button" onClick={() => setActive((value) => Math.max(0, value - 1))} disabled={active === 0} className={styles.tutorialBack}>
              <ArrowLeft size={17} aria-hidden /> Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActive((value) => Math.min(steps.length - 1, value + 1))}
              disabled={active === steps.length - 1}
              className={`${styles.btn} ${styles.btnDeep}`}
            >
              Berikutnya <ArrowRight size={17} aria-hidden />
            </button>
          </div>
          <p className={styles.caption}>Tangkapan layar memakai akun demo dengan data rekaan.</p>
        </div>
      </div>
    </div>
  );
}
