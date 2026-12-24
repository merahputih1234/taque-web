import LegalInfoPage from "@/components/LegalInfoPage";
import { termsOfUse } from "@/lib/legal-content";

export default function TermsOfUsePage() {
  return <LegalInfoPage document={termsOfUse} />;
}
