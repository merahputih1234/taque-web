"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function RegisterForm({ emailEnabled }: { emailEnabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: String(form.get("email") || "") }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Belum bisa mendaftar. Coba lagi.");
      setMessage(result.message || "Cek emailmu untuk kode verifikasi.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Belum bisa mendaftar. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {emailEnabled ? (
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <label className="block text-left text-sm font-semibold">
            Email aktif
            <input name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
          </label>
          <p className="text-sm leading-5 text-slate-500 dark:text-slate-400">Kami kirim kode 6 digit ke emailmu. Setelah itu, kamu bisa membuat kata sandi.</p>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white transition hover:bg-blue-800 disabled:opacity-60">
            {busy ? "Mengirim kode..." : "Kirim kode verifikasi"}
          </button>
          {message && <Link href="/verify-email" className="block text-center text-sm font-bold text-blue-700 hover:underline dark:text-blue-300">Masukkan kode verifikasi</Link>}
        </form>
      ) : (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          Pendaftaran email belum aktif. Isi pengaturan SMTP dan <code>NEXTAUTH_SECRET</code> di <code>.env.local</code>. Untuk Gmail, gunakan App Password, bukan kata sandi biasa.
        </p>
      )}
      <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-300">
        Sudah punya akun? <Link href="/login" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Masuk</Link>
      </p>
    </div>
  );
}
