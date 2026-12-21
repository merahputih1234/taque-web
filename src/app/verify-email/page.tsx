import AuthShell from "@/components/AuthShell";
import VerifyEmailForm from "@/components/VerifyEmailForm";

export default function VerifyEmailPage() {
  return (
    <AuthShell title="Aktifkan akun TaQue">
      <VerifyEmailForm />
    </AuthShell>
  );
}
