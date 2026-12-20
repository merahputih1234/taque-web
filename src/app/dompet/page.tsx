import Dashboard from "@/components/Dashboard";
import { getSiteContent } from "@/lib/site-content";

export default async function WalletPage() {
  const content = await getSiteContent();
  return <Dashboard dashboardTitle={content.dashboardTitle} dashboardSubtitle={content.dashboardSubtitle} />;
}
