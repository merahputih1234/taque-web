import "server-only";
import { prisma } from "@/lib/prisma";

export const DEFAULT_SITE_CONTENT = {
  dashboardTitle: "Halo, yuk cek keuanganmu",
  dashboardSubtitle: "Lihat uang masuk, uang keluar, dan tabunganmu hari ini.",
  announcementTitle: "Informasi TaQue",
  announcementBody: "",
  announcementEnabled: false,
};

export async function getSiteContent() {
  const content = await prisma.siteContent.findUnique({
    where: { id: "global" },
    select: {
      dashboardTitle: true,
      dashboardSubtitle: true,
      announcementTitle: true,
      announcementBody: true,
      announcementEnabled: true,
    },
  });
  return content ?? DEFAULT_SITE_CONTENT;
}
