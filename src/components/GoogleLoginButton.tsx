"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

export default function GoogleLoginButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function login() {
    setBusy(true);
    setError("");
    try {
      const result = await signIn("google", { callbackUrl: "/", redirect: false });
      if (result?.error) {
        setError("Tidak bisa masuk dengan Google. Jika aplikasinya masih dalam mode uji, pastikan emailmu sudah didaftarkan sebagai pengguna uji.");
      } else if (result?.url) {
        window.location.assign(result.url);
      } else {
        setError("Google belum menyelesaikan proses masuk. Coba lagi.");
      }
    } catch {
      setError("Tidak bisa masuk dengan Google. Tunggu sebentar, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => void login()}
        disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-xl bg-blue-700 px-5 py-3.5 font-bold text-white shadow-lg shadow-blue-900/15 transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
      >
        <span aria-hidden className="grid size-6 place-items-center rounded-full bg-white text-sm font-black text-blue-700">G</span>
        {busy ? "Membuka Google..." : "Masuk dengan Google"}
      </button>
      {error && <p role="alert" className="mt-3 text-center text-sm text-red-600">{error}</p>}
    </div>
  );
}
