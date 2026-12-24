import LegalInfoPage from "@/components/LegalInfoPage";
import { privacyPolicy } from "@/lib/legal-content";

export default function PrivacyPolicyPage() {
  return <LegalInfoPage document={privacyPolicy} />;
}
