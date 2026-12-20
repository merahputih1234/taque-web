"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

async function readResult(response: Response) {
  const result = await response.json() as { error?: string; message?: string };
  if (!response.ok) throw new Error(result.error || "Kode reset belum bisa dikirim. Coba lagi sebentar.");
  return result;
}

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await readResult(await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }));
      setCodeSent(true);
      setMessage(result.message || "Kalau email itu terdaftar, kami akan mengirim kode reset ke sana.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kode reset belum bisa dikirim. Coba lagi sebentar.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const code = String(form.get("code") || "");
    const password = String(form.get("password") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    if (password !== confirmPassword) {
      setError("Kata sandinya belum sama. Periksa lagi, ya.");
      setBusy(false);
      return;
    }

    try {
      const result = await readResult(await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, password }),
      }));
      setResetDone(true);
      setMessage(result.message || "Kata sandimu sudah diganti. Kamu bisa masuk lagi.");
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Kata sandi belum bisa diganti. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (resetDone) {
    return (
      <div className="space-y-4 text-center">
        <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{message}</p>
        <Link href="/login" className="inline-flex rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">Kembali ke login</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={(event) => void requestCode(event)} className="space-y-3">
        <label className="block text-left text-sm font-semibold">Email akun
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" required disabled={codeSent} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal disabled:bg-slate-100 dark:bg-slate-950 dark:disabled:bg-slate-800" />
        </label>
        <button disabled={busy} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-60">
          {busy ? "Mengirim kode..." : codeSent ? "Kirim ulang kode reset" : "Kirim kode reset"}
        </button>
      </form>

      {message && <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-100">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {codeSent && (
        <form onSubmit={(event) => void resetPassword(event)} className="space-y-3 border-t border-blue-100 pt-4 dark:border-slate-700">
          <label className="block text-left text-sm font-semibold">Kode reset 6 digit
            <input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-mono tracking-[.35em] font-normal dark:bg-slate-950" />
          </label>
          <label className="block text-left text-sm font-semibold">Kata sandi baru
            <input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
          </label>
          <label className="block text-left text-sm font-semibold">Ulangi kata sandi baru
            <input name="confirmPassword" type="password" minLength={8} maxLength={128} autoComplete="new-password" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
          </label>
          <button disabled={busy} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-60">{busy ? "Menyimpan..." : "Atur kata sandi baru"}</button>
        </form>
      )}

      <p className="text-center text-sm text-slate-600 dark:text-slate-300">
        Ingat kata sandi? <Link href="/login" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Kembali ke login</Link>
      </p>
    </div>
  );
}
