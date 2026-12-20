import Image from "next/image";
import { headers } from "next/headers";
import Link from "next/link";
import EmailLoginForm from "@/components/EmailLoginForm";
import GoogleLoginButton from "@/components/GoogleLoginButton";
import { isGoogleLoginConfigured } from "@/lib/auth-options";

export const instant = false;

export default async function LoginPage() {
  await headers();
  const configured = isGoogleLoginConfigured();
  const credentialsConfigured = Boolean(process.env.NEXTAUTH_SECRET?.trim());

  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-blue-50 via-white to-indigo-100 p-5 dark:from-slate-950 dark:via-slate-900 dark:to-blue-950">
      <section className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-7 shadow-xl shadow-blue-950/10 dark:border-slate-700 dark:bg-slate-900 sm:p-9">
        <div className="mx-auto mb-5 grid size-32 place-items-center overflow-hidden rounded-2xl bg-white">
          <Image src="/taque-logo.png" alt="Logo TaQue" width={128} height={128} priority className="size-full object-contain" />
        </div>
        <p className="text-center text-xs font-extrabold uppercase tracking-[.2em] text-blue-600">TaQue · Tabungan Que</p>
        <h1 className="mt-2 text-center text-3xl font-black text-slate-900 dark:text-white">Selamat datang</h1>
        <p className="mt-2 text-center text-sm leading-6 text-slate-600 dark:text-slate-300">Masuk dengan email/kata sandi atau Google. Jika alamatnya sama, keduanya membuka akun yang sama.</p>

        <div className="mt-7 space-y-5">
          {credentialsConfigured ? (
            <EmailLoginForm />
          ) : (
            <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">            Login belum siap. Pengelola perlu mengisi NEXTAUTH_SECRET di pengaturan server.</p>
          )}
          {configured && <div className="flex items-center gap-3 text-xs font-semibold text-slate-400"><span className="h-px flex-1 bg-blue-100 dark:bg-slate-700" />ATAU<span className="h-px flex-1 bg-blue-100 dark:bg-slate-700" /></div>}
          {configured ? (
            <GoogleLoginButton />
          ) : (
            <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
              Login Google belum disiapkan. Pengelola perlu mengatur OAuth Google dan alamat callback <code className="break-all">http://localhost:3000/api/auth/callback/google</code>. Langkahnya ada di bagian <b>Login Google</b> pada README.
            </div>
          )}
        </div>
        <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-300">
          Belum punya akun? <Link href="/register" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Daftar dengan email</Link>
        </p>
        <p className="mt-3 text-center text-sm">
          <Link href="/welcome" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Kembali ke halaman promosi TaQue</Link>
        </p>
        <p className="mt-5 text-center text-xs leading-5 text-slate-500 dark:text-slate-400">Catatan keuangan tiap akun tersimpan terpisah. Jika Google masih dalam mode uji, emailmu perlu didaftarkan sebagai pengguna uji.</p>
      </section>
    </main>
  );
}
