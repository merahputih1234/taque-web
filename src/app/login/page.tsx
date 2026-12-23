import { headers } from "next/headers";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import EmailLoginForm from "@/components/EmailLoginForm";
import GoogleLoginButton from "@/components/GoogleLoginButton";
import { googleCallbackError } from "@/lib/google-login-errors";
import { isGoogleLoginConfigured } from "@/lib/auth-options";

export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  await headers();
  const { error } = await searchParams;
  const callbackError = googleCallbackError(typeof error === "string" ? error : undefined);
  const configured = isGoogleLoginConfigured();
  const credentialsConfigured = Boolean(process.env.NEXTAUTH_SECRET?.trim());

  return (
    <AuthShell
      title="Selamat datang"
      description="Masuk dengan email/kata sandi atau Google. Jika alamatnya sama, keduanya membuka akun yang sama."
      footer={
        <>
          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
            Belum punya akun? <Link href="/register" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Daftar dengan email</Link>
          </p>
          <p className="mt-3 text-center text-sm">
            <Link href="/welcome" className="font-bold text-blue-700 hover:underline dark:text-blue-300">Kembali ke halaman promosi TaQue</Link>
          </p>
          <p className="mt-5 border-t border-[#ece6f8] pt-4 text-center text-xs leading-5 text-slate-500 dark:border-[#33265f] dark:text-slate-400">Catatan keuangan tiap akun tersimpan terpisah. Jika Google masih dalam mode uji, emailmu perlu didaftarkan sebagai pengguna uji.</p>
        </>
      }
    >
      <div className="space-y-5">
        {credentialsConfigured ? (
          <EmailLoginForm />
        ) : (
          <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">Login belum siap. Pengelola perlu mengisi NEXTAUTH_SECRET di pengaturan server.</p>
        )}
        {configured && <div className="flex items-center gap-3 text-xs font-semibold text-slate-400"><span className="h-px flex-1 bg-blue-100 dark:bg-slate-700" />ATAU<span className="h-px flex-1 bg-blue-100 dark:bg-slate-700" /></div>}
        {configured ? (
          <GoogleLoginButton callbackError={callbackError} />
        ) : (
          <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            Login Google belum disiapkan. Pengelola perlu mengatur OAuth Google dan alamat callback <code className="break-all">http://localhost:3000/api/auth/callback/google</code>. Langkahnya ada di bagian <b>Login Google</b> pada README.
          </div>
        )}
      </div>
    </AuthShell>
  );
}
