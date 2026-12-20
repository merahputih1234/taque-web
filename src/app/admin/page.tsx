import { redirect } from "next/navigation";
import AdminPanel from "@/components/AdminPanel";
import { getAdminAccount } from "@/lib/admin";

export default async function AdminPage() {
  if (!(await getAdminAccount())) redirect("/");
  return <AdminPanel />;
}
