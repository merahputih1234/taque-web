import { redirect } from "next/navigation";
import WhatsAppSettingsPage from "@/components/WhatsAppSettingsPage";
import { getAdminAccount } from "@/lib/admin";

export default async function AdminWhatsAppPage() {
  if (!(await getAdminAccount())) redirect("/");
  return <WhatsAppSettingsPage />;
}
