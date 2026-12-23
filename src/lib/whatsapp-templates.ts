export const ANNOUNCEMENT_TITLE_MAX = 60;
export const ANNOUNCEMENT_MESSAGE_MAX = 1000;

export type AnnouncementTemplate = {
  id: string;
  title: string;
  message: string;
  builtIn: boolean;
};

// The bot prefixes every announcement with "Halo <nama>!", so templates start with the body.
export const BUILT_IN_ANNOUNCEMENT_TEMPLATES: AnnouncementTemplate[] = [
  {
    id: "builtin-apology-downtime",
    title: "Maaf, Dyna sempat bermasalah",
    builtIn: true,
    message: [
      "Mohon maaf ya, Dyna sempat bermasalah dan beberapa pesanmu mungkin tidak dibalas atau tidak tercatat 🙏",
      "",
      "Semuanya sudah kami perbaiki. Kalau ada transaksi yang belum masuk, kirim ulang saja ya, misalnya _makan 25rb_. Ketik *riwayat* dulu untuk mengecek supaya tidak tercatat dua kali.",
      "",
      "Terima kasih sudah sabar dan tetap pakai TaQue 💜",
    ].join("\n"),
  },
  {
    id: "builtin-maintenance",
    title: "Pemeliharaan terjadwal",
    builtIn: true,
    message: [
      "Dyna akan menjalani pemeliharaan sebentar pada [tanggal, jam] WIB 🛠️",
      "",
      "Selama pemeliharaan, pesan ke Dyna mungkin belum dibalas. Setelah selesai, kirim ulang transaksi yang belum tercatat ya.",
      "",
      "Terima kasih atas pengertiannya 💜",
    ].join("\n"),
  },
  {
    id: "builtin-new-feature",
    title: "Fitur baru",
    builtIn: true,
    message: [
      "Ada yang baru di TaQue 🎉",
      "",
      "[Jelaskan fitur barunya dalam 1–2 kalimat.]",
      "",
      "Coba sekarang: ketik *menu* untuk melihat semua perintah Dyna.",
    ].join("\n"),
  },
  {
    id: "builtin-record-reminder",
    title: "Ajak rutin mencatat",
    builtIn: true,
    message: [
      "Sudah catat pengeluaran hari ini? 📝",
      "",
      "Cukup ketik biasa ke Dyna, misalnya _kopi 20rb_ atau _makan 25k, parkir 5k_. Ketik *rekap* untuk melihat ringkasan hari ini.",
    ].join("\n"),
  },
  {
    id: "builtin-channel",
    title: "Ajak ikuti Channel",
    builtIn: true,
    message: [
      "Jangan lupa ikuti Channel WhatsApp TaQue untuk kabar fitur baru dan tips keuangan dari Dyna 😉",
      "",
      "https://whatsapp.com/channel/0029Vb9Ufq36mYPVLwGFHn23",
    ].join("\n"),
  },
];
