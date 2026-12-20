import LegalInfoPage from "@/components/LegalInfoPage";

export default function PrivacyPolicyPage() {
  return (
    <LegalInfoPage
      title="Kebijakan Privasi"
      description="TaQue menggunakan informasi akun dan data keuangan untuk menyediakan fitur pencatatan, perencanaan, serta laporan."
      sections={[
        {
          title: "Informasi yang digunakan",
          paragraphs: [
            "Informasi dapat mencakup email dan profil akun, transaksi, target tabungan, utang/piutang, preferensi pengingat, serta nomor WhatsApp yang kamu tambahkan.",
            "Jika kamu menautkan nomor WhatsApp, Bot Dyna menggunakan nama profil TaQue untuk salam sambutan, balasan shortcut, dan rekap atau pengingat yang kamu aktifkan. Kamu dapat menghapus nomor dari Profil untuk menghentikan integrasi.",
            "TaQue menggunakan foto profil, chat Dyna, atau foto struk saat kamu membuka fitur terkait. Periksa hasil pembacaan struk sebelum menyimpan transaksi.",
            "Masukan dan saran yang dikirim melalui website promosi disimpan untuk evaluasi dan hanya dapat dibaca pengelola TaQue. Hindari menyertakan informasi pribadi atau rahasia dalam pesan.",
          ],
        },
        {
          title: "Penyimpanan dan integrasi",
          paragraphs: [
            "Data akun TaQue disimpan di PostgreSQL yang dikelola penyedia aplikasi. Catatan keuangan dipisahkan untuk tiap akun.",
            "Saat fitur integrasi digunakan, permintaan yang diperlukan dapat diproses oleh penyedia terkait, seperti Google untuk autentikasi/AI atau layanan WhatsApp yang dikonfigurasi. Ketersediaan dan praktik privasi penyedia tersebut mengikuti ketentuan mereka.",
          ],
        },
        {
          title: "Keamanan dan kendali",
          paragraphs: [
            "Kredensial integrasi disimpan dan digunakan di sisi server, bukan ditampilkan sebagai API key di halaman web. Jangan membagikan kata sandi atau kode verifikasi kepada orang lain.",
            "Kamu dapat menghapus akun beserta data terkait secara permanen melalui Profil → Akun & keamanan. Untuk permintaan akses atau koreksi lain, hubungi pengelola TaQue yang menyediakan aplikasi ini sesuai kebijakan dan aturan yang berlaku.",
          ],
        },
      ]}
    />
  );
}
