import { headers } from "next/headers";
import AuthShell from "@/components/AuthShell";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

export const instant = false;

export default async function ForgotPasswordPage() {
  await headers();
  return (
    <AuthShell
      title="Lupa kata sandi?"
      description="Masukkan email akunmu. Kalau terdaftar, kami kirim kode reset yang berlaku selama 30 menit."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
