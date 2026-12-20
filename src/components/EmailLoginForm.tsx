"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";

export default function EmailLoginForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", {
        email: String(form.get("email") || ""),
        password: String(form.get("password") || ""),
        callbackUrl: "/",
        redirect: false,
      });
      if (result?.error) {
        setError("Email atau kata sandi belum cocok. Pastikan emailmu sudah diverifikasi.");
      } else if (result?.url) {
        window.location.assign(result.url);
      } else {
        setError("Tidak bisa masuk. Coba sekali lagi.");
      }
    } catch {
      setError("Koneksi sedang bermasalah. Coba masuk lagi sebentar lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <label className="block text-left text-sm font-semibold">
        Email
        <input name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
      </label>
      <label className="block text-left text-sm font-semibold">
        Kata sandi
        <input name="password" type="password" autoComplete="current-password" required className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-normal dark:bg-slate-950" />
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-blue-700 px-5 py-3 font-bold text-white transition hover:bg-blue-800 disabled:opacity-60">
        {busy ? "Sedang masuk..." : "Masuk dengan email"}
      </button>
      <p className="text-right text-sm">
        <Link href="/forgot-password" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Lupa kata sandi?</Link>
      </p>
    </form>
  );
}
