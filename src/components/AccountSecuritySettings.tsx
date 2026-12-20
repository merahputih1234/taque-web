"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ChevronDown } from "lucide-react";

type Props = {
  email: string;
  hasPassword: boolean;
};

async function readResult(response: Response) {
  const result = await response.json() as { error?: string; message?: string };
  if (!response.ok) throw new Error(result.error || "Perubahan akun belum tersimpan. Coba lagi.");
  return result;
}

export default function AccountSecuritySettings({ email, hasPassword }: Props) {
  const [newEmail, setNewEmail] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  async function requestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailBusy(true);
    setEmailError("");
    setEmailMessage("");
    const form = new FormData(event.currentTarget);
    const requestedEmail = String(form.get("email") || "").trim();
    try {
      const result = await readResult(await fetch("/api/account/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: requestedEmail }),
      }));
      setPendingEmail(requestedEmail);
      setEmailCodeSent(true);
      setEmailCode("");
      setEmailMessage(result.message || "Cek email barumu untuk kode konfirmasi.");
    } catch (requestError) {
      setEmailError(requestError instanceof Error ? requestError.message : "Kode konfirmasi belum bisa dikirim. Coba lagi.");
    } finally {
      setEmailBusy(false);
    }
  }

  async function confirmEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailBusy(true);
    setEmailError("");
    const form = new FormData(event.currentTarget);
    try {
      await readResult(await fetch("/api/account/email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: String(form.get("code") || "") }),
      }));
      const result = await signOut({ callbackUrl: "/login", redirect: false });
      window.location.assign(result?.url || "/login");
    } catch (confirmError) {
      setEmailError(confirmError instanceof Error ? confirmError.message : "Email belum bisa dikonfirmasi. Coba lagi.");
    } finally {
      setEmailBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordBusy(true);
    setPasswordError("");
    setPasswordMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const currentPassword = String(form.get("currentPassword") || "");
    const newPassword = String(form.get("newPassword") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    if (newPassword !== confirmPassword) {
      setPasswordError("Kata sandi baru dan ulangannya belum sama.");
      setPasswordBusy(false);
      return;
    }

    try {
      const result = await readResult(await fetch("/api/account/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      }));
      formElement.reset();
      setPasswordMessage(result.message || "Kata sandi sudah diganti.");
    } catch (changeError) {
      setPasswordError(changeError instanceof Error ? changeError.message : "Kata sandi belum bisa diganti. Coba lagi.");
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <details className="group mt-4 rounded-xl border border-blue-100 dark:border-slate-700">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4">
        <span>
          <span className="block text-sm font-bold">Ubah email & kata sandi</span>
          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">Perbarui email atau kata sandi akunmu</span>
        </span>
        <ChevronDown size={18} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-5 border-t border-blue-100 p-4 dark:border-slate-700">
        <p className="break-all text-sm text-slate-500 dark:text-slate-400">Email akun saat ini: {email || "Belum diatur"}</p>

        <form onSubmit={(event) => void requestEmailChange(event)} className="space-y-3 rounded-xl bg-blue-50/70 p-4 dark:bg-slate-800">
          <h3 className="font-bold">Ganti email akun</h3>
          <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">Kami kirim kode ke email baru. Alamatnya berubah setelah kamu memasukkan kode tersebut.</p>
          <label className="block text-sm font-semibold">Email baru
            <input name="email" type="email" autoComplete="email" required maxLength={254} value={newEmail} onChange={(event) => setNewEmail(event.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 bg-white p-3 font-normal dark:bg-slate-950" />
          </label>
          <button disabled={emailBusy} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{emailBusy ? "Mengirim kode..." : "Kirim kode ke email baru"}</button>
          {emailMessage && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{emailMessage}</p>}
          {emailError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{emailError}</p>}
        </form>

        {emailCodeSent && (
          <form onSubmit={(event) => void confirmEmailChange(event)} className="space-y-3 rounded-xl border border-blue-100 p-4 dark:border-slate-700">
            <p className="text-sm">Masukkan kode yang dikirim ke <b className="break-all">{pendingEmail}</b>.</p>
            <label className="block text-sm font-semibold">Kode 6 digit
              <input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" required value={emailCode} onChange={(event) => setEmailCode(event.target.value)} className="mt-1 w-full rounded-xl border border-blue-100 p-3 font-mono tracking-[.35em] dark:bg-slate-950" />
            </label>
            <button disabled={emailBusy} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{emailBusy ? "Memverifikasi..." : "Konfirmasi email baru"}</button>
          </form>
        )}

        {hasPassword ? (
          <form onSubmit={(event) => void changePassword(event)} className="space-y-3 rounded-xl bg-blue-50/70 p-4 dark:bg-slate-800">
            <h3 className="font-bold">Ganti kata sandi</h3>
            <label className="block text-sm font-semibold">Kata sandi saat ini
              <input name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={128} required className="mt-1 w-full rounded-xl border border-blue-100 bg-white p-3 font-normal dark:bg-slate-950" />
            </label>
            <label className="block text-sm font-semibold">Kata sandi baru
              <input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="mt-1 w-full rounded-xl border border-blue-100 bg-white p-3 font-normal dark:bg-slate-950" />
            </label>
            <label className="block text-sm font-semibold">Ulangi kata sandi baru
              <input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="mt-1 w-full rounded-xl border border-blue-100 bg-white p-3 font-normal dark:bg-slate-950" />
            </label>
            <button disabled={passwordBusy} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{passwordBusy ? "Menyimpan..." : "Simpan kata sandi baru"}</button>
            {passwordMessage && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{passwordMessage}</p>}
            {passwordError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{passwordError}</p>}
          </form>
        ) : (
          <div className="rounded-xl bg-blue-50/70 p-4 text-sm dark:bg-slate-800">
            <p>Kamu belum membuat kata sandi untuk login dengan email.</p>
            <Link href="/forgot-password" className="mt-2 inline-flex font-bold text-blue-700 hover:underline dark:text-blue-300">Buat atau atur ulang kata sandi</Link>
          </div>
        )}
      </div>
    </details>
  );
}
