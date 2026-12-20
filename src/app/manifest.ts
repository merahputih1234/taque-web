import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TaQue — Tabungan Que",
    short_name: "TaQue",
    description: "Catat, atur, dan rencanakan keuanganmu bersama TaQue.",
    start_url: "/",
    display: "standalone",
    background_color: "#eff6ff",
    theme_color: "#1d4ed8",
    icons: [
      { src: "/icons/taque-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/taque-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
