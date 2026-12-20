"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

export default function SignOutButton() {
  const [error, setError] = useState("");

  async function logout() {
    setError("");
    try {
      const result = await signOut({ callbackUrl: "/login", redirect: false });
      if (!result.url) throw new Error("Tidak bisa keluar dari akun. Coba lagi.");
      window.location.assign(result.url);
    } catch {
      setError("Tidak bisa keluar dari akun. Periksa koneksi, lalu coba lagi.");
    }
  }

  return (
    <div>
      <button type="button" onClick={() => void logout()} className="flex w-full items-center gap-3 rounded-xl p-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950">
        <LogOut size={18} />
        Keluar dari TaQue
      </button>
      {error && <p role="alert" className="px-3 text-xs text-red-600">{error}</p>}
    </div>
  );
}
