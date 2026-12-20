import LegalInfoPage from "@/components/LegalInfoPage";

export default function TermsOfUsePage() {
  return (
    <LegalInfoPage
      title="Ketentuan Penggunaan"
      description="Dengan menggunakan TaQue, kamu setuju untuk memakai layanan secara bertanggung jawab dan menjaga keamanan akun."
      sections={[
        {
          title: "Akun dan data",
          paragraphs: [
            "Gunakan akun yang kamu miliki atau berhak gunakan, dan jaga kerahasiaan kata sandi serta kode verifikasi. Kamu bertanggung jawab memastikan catatan transaksi dan informasi yang dimasukkan sudah tepat.",
            "Jangan mencoba mengakses data akun lain, mengganggu layanan, atau menyalahgunakan integrasi TaQue.",
          ],
        },
        {
          title: "Dyna AI dan Scan Struk OCR",
          paragraphs: [
            "Hasil yang dihasilkan AI atau OCR dapat keliru. Periksa nominal, tanggal, kategori, dan detail lainnya; transaksi tidak seharusnya dicatat sebelum kamu mengonfirmasinya.",
            "TaQue adalah alat bantu pencatatan dan perencanaan. Informasi aplikasi bukan pengganti nasihat profesional keuangan, pajak, atau hukum.",
          ],
        },
        {
          title: "Integrasi dan ketersediaan",
          paragraphs: [
            "Fitur Dyna AI, OCR, email, Google, dan Bot WhatsApp bergantung pada konfigurasi serta layanan pihak ketiga. Fitur tersebut dapat berubah atau tidak tersedia sewaktu-waktu.",
            "Penggunaan layanan pihak ketiga juga tunduk pada ketentuan dan kebijakan penyedia masing-masing.",
          ],
        },
      ]}
    />
  );
}
