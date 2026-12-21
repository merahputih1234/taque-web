"use client";

import { useState } from "react";
import styles from "./welcome.module.css";

type DemoState = "ask" | "saved" | "edit";

/** Contoh percakapan dengan Dyna: tombol Simpan/Ubah hanya simulasi, tidak menyimpan data apa pun. */
export default function ChatDemo() {
  const [state, setState] = useState<DemoState>("ask");

  return (
    <div className={styles.convo}>
      <div className={`${styles.msg} ${styles.me}`}>tgl 8 beli baso 15k</div>
      <div className={`${styles.msg} ${styles.dy}`}>
        Siap! Aku baca begini, sudah benar?
        <div className={styles.rec}>
          <span>8 Des</span>
          <span>
            Baso <span className={styles.tag}>Makanan</span>
          </span>
          <strong>−Rp 15.000</strong>
        </div>
        {state === "ask" ? (
          <div className={styles.ok}>
            <button type="button" className={styles.yes} onClick={() => setState("saved")}>
              Simpan
            </button>
            <button type="button" className={styles.no} onClick={() => setState("edit")}>
              Ubah
            </button>
          </div>
        ) : (
          <p className={styles.saved} role="status">
            {state === "saved"
              ? "✓ Tersimpan ke Pengeluaran · Makanan."
              : "Oke, kamu bisa ubah nominal atau kategorinya dulu sebelum disimpan."}
            {" "}
            <button type="button" className={styles.again} onClick={() => setState("ask")}>
              Ulangi contoh
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
