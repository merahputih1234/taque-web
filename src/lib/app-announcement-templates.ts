/** Keep in sync with APP_ANNOUNCEMENT_TEMPLATES in the Android app (ui/admin/AppAnnouncementTemplates.kt). */
export const APP_ANNOUNCEMENT_TITLE_MAX = 80;
export const APP_ANNOUNCEMENT_BODY_MAX = 1000;

export type AppAnnouncementTemplate = { id: string; title: string; body: string };

/**
 * Plain text: the app shows these as they are, so no WhatsApp *bold* or _italic_.
 * Text in [brackets] is filled in before sending.
 */
export const APP_ANNOUNCEMENT_TEMPLATES: AppAnnouncementTemplate[] = [
  {
    id: "new-feature",
    title: "Fitur baru di TaQue",
    body: [
      "Ada fitur baru di TaQue: [jelaskan fitur dalam 1–2 kalimat].",
      "",
      "Coba sekarang dari menu utama, dan kabari kami kalau ada masukan ya.",
    ].join("\n"),
  },
  {
    id: "maintenance",
    title: "Pemeliharaan terjadwal",
    body: [
      "TaQue dan Dyna akan menjalani pemeliharaan singkat pada [tanggal, jam] WIB.",
      "",
      "Selama itu, beberapa fitur mungkin belum bisa dipakai. Terima kasih atas pengertiannya.",
    ].join("\n"),
  },
  {
    id: "incident-resolved",
    title: "Gangguan sudah diperbaiki",
    body: [
      "Maaf ya, sempat ada gangguan di TaQue dan Dyna belum bisa membalas beberapa pesan.",
      "",
      "Sekarang semuanya sudah normal. Kalau ada transaksi yang belum tercatat, cek dulu di Riwayat supaya tidak tercatat dua kali, lalu kirim ulang yang belum masuk.",
    ].join("\n"),
  },
  {
    id: "record-habit",
    title: "Yuk catat pengeluaran hari ini",
    body: [
      "Sudah catat pengeluaran hari ini? Cukup ketik biasa ke Dyna, misalnya \"makan 25k\" atau \"kopi 20rb\".",
      "",
      "Rutin mencatat bikin rekap keuanganmu makin akurat.",
    ].join("\n"),
  },
  {
    id: "channel",
    title: "Ikuti Channel WhatsApp TaQue",
    body: [
      "Kabar fitur baru dan tips keuangan dari Dyna ada di Channel WhatsApp TaQue. Ikuti di sini:",
      "",
      "https://whatsapp.com/channel/0029Vb9Ufq36mYPVLwGFHn23",
    ].join("\n"),
  },
];
