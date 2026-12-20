import Image from "next/image";
import { headers } from "next/headers";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

export const instant = false;

export default async function ForgotPasswordPage() {
  await headers();
  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-blue-50 via-white to-indigo-100 p-5 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950">
      <section className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-7 shadow-xl shadow-blue-950/10 dark:border-slate-700 dark:bg-slate-900 sm:p-9">
        <div className="mx-auto mb-5 grid size-20 place-items-center overflow-hidden rounded-2xl bg-white">
          <Image src="/taque-mark.png" alt="Logo TaQue" width={80} height={80} priority className="size-full object-contain" />
        </div>
        <h1 className="mb-2 text-center text-2xl font-black text-slate-900 dark:text-white">Lupa kata sandi?</h1>
        <p className="mb-5 text-center text-sm leading-6 text-slate-600 dark:text-slate-300">Masukkan email akunmu. Kalau terdaftar, kami kirim kode reset yang berlaku selama 30 menit.</p>
        <ForgotPasswordForm />
      </section>
    </main>
  );
}
