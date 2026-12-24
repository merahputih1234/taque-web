/*
 * Isi Kebijakan Privasi dan Ketentuan Penggunaan.
 * Aplikasi Android menampilkan teks yang sama (ui/legal/LegalTexts.kt): ubah keduanya bersamaan.
 * Sengaja tidak menyebut nama perangkat lunak, basis data, atau penyedia layanan yang dipakai di balik layar.
 */

export type LegalSection = { title: string; paragraphs: string[] };
export type LegalHighlight = { title: string; text: string };
export type LegalDocument = {
  title: string;
  description: string;
  updated: string;
  highlights: LegalHighlight[];
  sections: LegalSection[];
};

export const LEGAL_UPDATED = "24 Desember 2026";

export const privacyPolicy: LegalDocument = {
  title: "Kebijakan Privasi",
  description:
    "Catatan keuanganmu adalah urusan pribadi. Halaman ini menjelaskan data apa yang TaQue pakai, untuk apa, dan bagaimana kamu tetap memegang kendali.",
  updated: LEGAL_UPDATED,
  highlights: [
    { title: "Hanya untuk fitur", text: "Data dipakai untuk menjalankan TaQue, bukan untuk dijual atau iklan." },
    { title: "Terpisah per akun", text: "Catatanmu tidak bisa dilihat pengguna lain." },
    { title: "Kamu yang pegang kendali", text: "Ubah, reset, atau hapus akun kapan saja dari Profil." },
  ],
  sections: [
    {
      title: "Data yang kami gunakan",
      paragraphs: [
        "Data akun: nama, alamat email, foto profil, dan jawaban kuesioner awal. Kata sandi disimpan dalam bentuk acak satu arah sehingga tidak bisa dibaca siapa pun, termasuk tim TaQue.",
        "Data keuangan yang kamu catat: transaksi, saldo dompet dan aset, target tabungan, budget, utang dan piutang, beserta catatan tambahannya.",
        "Isi yang kamu kirim ke Dyna, seperti pesan chat dan foto struk yang kamu pilih untuk dibaca, serta nomor WhatsApp bila kamu menautkannya.",
        "Data perangkat yang diperlukan agar notifikasi sampai ke HP yang benar, dan masukan yang kamu kirim lewat formulir masukan.",
      ],
    },
    {
      title: "Untuk apa data dipakai",
      paragraphs: [
        "Menjalankan fitur TaQue: mencatat transaksi, menghitung ringkasan, memantau target dan budget, menyusun laporan, serta menyiapkan catatan dari chat atau foto struk yang kamu periksa sebelum disimpan.",
        "Mengirim notifikasi aktivitas, pengingat yang kamu aktifkan, dan pengumuman penting tentang layanan.",
        "Menjaga keamanan akun, mencegah penyalahgunaan, dan memperbaiki layanan berdasarkan masukan pengguna.",
        "TaQue tidak menjual data pribadimu dan tidak memakainya untuk iklan.",
      ],
    },
    {
      title: "Mitra layanan",
      paragraphs: [
        "Beberapa fitur dijalankan bersama mitra layanan tepercaya, misalnya untuk masuk ke akun, mengirim email verifikasi, mengirim notifikasi ke HP, membaca chat dan foto struk, serta mengirim pesan WhatsApp.",
        "Mitra hanya menerima data yang diperlukan untuk fitur terkait. Misalnya, foto struk baru dikirim untuk dibaca saat kamu memilih fitur tersebut, dan pesan WhatsApp hanya dikirim bila nomormu sudah ditautkan.",
      ],
    },
    {
      title: "Penyimpanan dan keamanan",
      paragraphs: [
        "Data disimpan pada sistem yang dikelola tim TaQue dengan akses terbatas. Data setiap akun dipisahkan, dan koneksi antara aplikasi, web, dan layanan TaQue dienkripsi.",
        "Isi tab Notifikasi dihapus otomatis setelah 90 hari. Data akun dan catatan keuangan disimpan selama akunmu aktif, sampai kamu menghapusnya.",
        "Jaga kerahasiaan kata sandi dan kode verifikasi. Tim TaQue tidak akan pernah meminta keduanya.",
      ],
    },
    {
      title: "Hak dan kendalimu",
      paragraphs: [
        "Lihat dan perbarui data diri di Profil, unduh laporan transaksi, dan atur izin notifikasi dari pengaturan HP atau pengingat harian di Profil.",
        "Hapus nomor WhatsApp dari Profil kapan saja. Reset seluruh data keuangan atau hapus akun beserta semua datanya secara permanen melalui Profil → Akun & keamanan.",
        "Untuk pertanyaan atau permintaan lain terkait data pribadimu, kirim pesan lewat formulir masukan di halaman utama TaQue atau di Profil aplikasi.",
      ],
    },
    {
      title: "Perubahan kebijakan",
      paragraphs: [
        "Bila kebijakan ini berubah, kami memberi tahu lewat pengumuman di tab Notifikasi dan memperbarui tanggal di halaman ini. Dengan tetap memakai TaQue setelah perubahan, kamu menyetujui kebijakan yang baru.",
      ],
    },
  ],
};

export const termsOfUse: LegalDocument = {
  title: "Ketentuan Penggunaan",
  description:
    "Aturan main yang sederhana supaya TaQue tetap aman dan nyaman dipakai semua orang. Dengan membuat akun atau memakai TaQue, kamu menyetujui ketentuan ini.",
  updated: LEGAL_UPDATED,
  highlights: [
    { title: "Alat bantu catat", text: "TaQue tidak menyimpan atau memindahkan uang sungguhan." },
    { title: "Periksa dulu", text: "Hasil baca Dyna bisa keliru; cek sebelum menyimpan." },
    { title: "Pakai dengan baik", text: "Jaga akunmu dan jangan ganggu pengguna lain." },
  ],
  sections: [
    {
      title: "Tentang TaQue",
      paragraphs: [
        "TaQue adalah alat bantu untuk mencatat dan merencanakan keuangan pribadi. TaQue bukan bank, dompet elektronik, atau layanan pembayaran, dan tidak menyimpan maupun memindahkan uang sungguhan.",
        "Semua saldo dan angka yang tampil berasal dari catatan yang kamu buat sendiri.",
      ],
    },
    {
      title: "Akunmu",
      paragraphs: [
        "Gunakan data yang benar saat mendaftar, dan jaga kerahasiaan kata sandi serta kode verifikasi. Kamu bertanggung jawab atas aktivitas yang terjadi di akunmu.",
        "Bila curiga akunmu dipakai orang lain, segera ganti kata sandi dan beri tahu kami lewat formulir masukan.",
      ],
    },
    {
      title: "Penggunaan yang wajar",
      paragraphs: [
        "Jangan mencoba mengakses akun atau data orang lain, mengganggu atau membebani layanan, mengirim pesan massal lewat Bot WhatsApp, atau memakai TaQue untuk kegiatan yang melanggar hukum.",
        "Jangan membongkar, mengubah, atau menyebarkan ulang aplikasi TaQue untuk tujuan yang merugikan.",
      ],
    },
    {
      title: "Dyna dan pembacaan struk",
      paragraphs: [
        "Dyna membantu menyiapkan catatan dari chat dan foto struk, tetapi hasilnya bisa keliru. Periksa nominal, tanggal, dan kategori sebelum menyimpan; tidak ada catatan yang tersimpan tanpa persetujuanmu.",
        "Saran dan ringkasan dari TaQue bersifat umum, bukan pengganti nasihat profesional di bidang keuangan, pajak, atau hukum.",
      ],
    },
    {
      title: "Aplikasi Android dan notifikasi",
      paragraphs: [
        "Unduh aplikasi TaQue hanya dari tombol resmi di situs TaQue, dan pasang pembaruan agar fitur serta perlindungan terbaru tetap berjalan.",
        "Dengan memakai TaQue, kamu menerima notifikasi aktivitas, pengingat yang kamu aktifkan, dan pengumuman layanan. Notifikasi bisa diatur kapan saja dari pengaturan HP atau Profil.",
      ],
    },
    {
      title: "Ketersediaan layanan",
      paragraphs: [
        "Kami berusaha menjaga TaQue tetap tersedia, tetapi layanan bisa berhenti sementara untuk perawatan atau gangguan teknis. Fitur juga dapat berubah, bertambah, atau dihentikan.",
        "Simpan laporan penting secara berkala. TaQue tidak bertanggung jawab atas keputusan keuangan yang diambil berdasarkan catatan di aplikasi.",
      ],
    },
    {
      title: "Penangguhan dan penghapusan",
      paragraphs: [
        "Akun yang melanggar ketentuan ini dapat dibekukan atau dihapus. Kamu juga bisa menghapus akunmu sendiri kapan saja melalui Profil → Akun & keamanan.",
      ],
    },
    {
      title: "Perubahan ketentuan",
      paragraphs: [
        "Ketentuan ini dapat diperbarui. Perubahan penting diumumkan lewat tab Notifikasi, dan tanggal di halaman ini ikut diperbarui.",
      ],
    },
  ],
};
