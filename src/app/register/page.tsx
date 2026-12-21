import Link from "next/link";
import { headers } from "next/headers";
import AuthShell from "@/components/AuthShell";
import RegisterForm from "@/components/RegisterForm";
import { isEmailVerificationConfigured } from "@/lib/email-verification";

export const instant = false;

export default async function RegisterPage() {
  await headers();
  return (
    <AuthShell
      title="Buat akun"
      description="Pakai email yang bisa kamu buka. Setelah verifikasi, buat kata sandi dan lengkapi profil singkatmu."
      footer={
        <p className="mt-3 text-center text-sm">
          <Link href="/welcome" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Kembali ke halaman promosi TaQue</Link>
        </p>
      }
    >
      <RegisterForm emailEnabled={isEmailVerificationConfigured()} />
    </AuthShell>
  );
}
