"use client";

import { useState, type FormEvent } from "react";
import { signOut } from "next-auth/react";
import { AlertTriangle, Trash2 } from "lucide-react";

type Props = {
  email: string;
  hasPassword: boolean;
};

export default function AccountDeletionSettings({ email, hasPassword }: Props) {
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [confirmationText, setConfirmationText] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: confirmationEmail,
          confirmation: confirmationText,
          ...(hasPassword ? { password } : {}),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Akun belum bisa dihapus. Coba lagi.");

      try {
        const signedOut = await signOut({ callbackUrl: "/welcome", redirect: false });
        window.location.assign(signedOut?.url || "/welcome");
      } catch {
        setError("Akun sudah dihapus, tetapi kamu belum keluar. Muat ulang halaman ini.");
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Akun belum bisa dihapus. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-4 rounded-xl border border-red-200 dark:border-red-900">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl p-4 text-sm font-bold text-red-800 dark:text-red-300">
        <AlertTriangle size={18} />
        Hapus akun secara permanen
      </summary>
      <div className="border-t border-red-100 p-4 dark:border-red-900">
        <p className="text-sm leading-6 text-slate-700 dark:text-slate-300">
          Akun, transaksi, tabungan, utang/piutang, foto profil, dan pengaturanmu akan dihapus permanen. Setelah dihapus, data ini tidak bisa dipulihkan.
        </p>
        <form onSubmit={(event) => void deleteAccount(event)} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold">
            Ketik email akun untuk konfirmasi
            <input
              type="email"
              autoComplete="email"
              required
              value={confirmationEmail}
              onChange={(event) => setConfirmationEmail(event.target.value)}
              placeholder={email}
              className="mt-1 w-full rounded-xl border border-red-200 bg-white p-3 font-normal dark:border-red-900 dark:bg-slate-950"
            />
          </label>
          {hasPassword && (
            <label className="block text-sm font-semibold">
              Kata sandi saat ini
              <input
                type="password"
                autoComplete="current-password"
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-xl border border-red-200 bg-white p-3 font-normal dark:border-red-900 dark:bg-slate-950"
              />
            </label>
          )}
          <label className="block text-sm font-semibold">
            Ketik <span className="font-black text-red-700 dark:text-red-300">HAPUS</span> untuk mengonfirmasi
            <input
              type="text"
              autoComplete="off"
              required
              value={confirmationText}
              onChange={(event) => setConfirmationText(event.target.value)}
              className="mt-1 w-full rounded-xl border border-red-200 bg-white p-3 font-normal dark:border-red-900 dark:bg-slate-950"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-800 disabled:opacity-60">
            <Trash2 size={16} />
            {busy ? "Menghapus akun..." : "Hapus akun dan seluruh data"}
          </button>
        </form>
      </div>
    </details>
  );
}
