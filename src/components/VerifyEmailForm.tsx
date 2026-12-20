"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function VerifyEmailForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "");
    const code = String(form.get("code") || "");
    const password = String(form.get("password") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    if (password !== confirmPassword) {
      setError("Kata sandinya belum sama. Periksa lagi, ya.");
      setBusy(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, password }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Verifikasi email belum berhasil. Coba lagi.");
      setVerified(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Verifikasi email belum berhasil. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (verified) {
    return (
      <div className="text-center">
        <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Emailmu sudah terverifikasi. Kamu bisa masuk sekarang.</p>
        <Link href="/login" className="mt-4 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">Lanjut masuk</Link>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <p className="text-sm leading-5 text-slate-600 dark:text-slate-300">Masukkan kode 6 digit dari emailmu, lalu buat kata sandi untuk akun TaQue.</p>
      <label className="block text-left text-sm font-semibold">
        Email aktif
        <input name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
      </label>
      <label className="block text-left text-sm font-semibold">
        Kode verifikasi
        <input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-mono text-lg tracking-[.35em] font-normal dark:bg-slate-950" />
      </label>
      <label className="block text-left text-sm font-semibold">
        Kata sandi baru
        <input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
      </label>
      <label className="block text-left text-sm font-semibold">
        Ulangi kata sandi
        <input name="confirmPassword" type="password" minLength={8} maxLength={128} autoComplete="new-password" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-60">
        {busy ? "Mengaktifkan akun..." : "Verifikasi email & buat akun"}
      </button>
      <p className="text-center text-sm text-slate-600 dark:text-slate-300">
        Belum menerima kode? <Link href="/register" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Kirim ulang</Link>
      </p>
    </form>
  );
}
