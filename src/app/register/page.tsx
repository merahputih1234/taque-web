import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import RegisterForm from "@/components/RegisterForm";
import { isEmailVerificationConfigured } from "@/lib/email-verification";

export const instant = false;

export default async function RegisterPage() {
  await headers();
  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-blue-50 via-white to-indigo-100 p-5 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950">
      <section className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-7 shadow-xl shadow-blue-950/10 dark:border-slate-700 dark:bg-slate-900 sm:p-9">
        <div className="mx-auto mb-5 grid size-20 place-items-center overflow-hidden rounded-2xl bg-white">
          <Image src="/taque-mark.png" alt="Logo TaQue" width={80} height={80} priority className="size-full object-contain" />
        </div>
        <p className="text-center text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">TaQue · Tabungan Que</p>
        <h1 className="mt-2 text-center text-2xl font-black text-slate-900 dark:text-white">Buat akun</h1>
        <p className="mb-6 mt-2 text-center text-sm leading-6 text-slate-600 dark:text-slate-300">Pakai email yang bisa kamu buka. Setelah verifikasi, buat kata sandi dan lengkapi profil singkatmu.</p>
        <RegisterForm emailEnabled={isEmailVerificationConfigured()} />
        <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          <Link href="/login" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Kembali ke login</Link>
        </p>
        <p className="mt-3 text-center text-sm">
          <Link href="/welcome" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Kembali ke halaman promosi TaQue</Link>
        </p>
      </section>
    </main>
  );
}
