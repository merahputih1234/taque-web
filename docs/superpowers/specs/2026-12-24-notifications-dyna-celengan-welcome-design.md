# Notifikasi, pengumuman admin, Dyna celengan, website utama, halaman legal

Diminta pemilik (2026-12-24), dengan instruksi "setelah itu langsung deploykan saja".

## Keputusan

### Notifikasi (web + aplikasi)
- Tab baru di antara Kredit dan Profil. Label menu bawah "Notif" (tidak muat "Notifikasi" di HP 360 dp), judul halaman dan sidebar web "Notifikasi". Lencana merah = jumlah belum dilihat.
- Isi: pengumuman Admin TaQue; pemasukan/pengeluaran dari semua jalur; setoran/penarikan target (termasuk alokasi otomatis); target baru, target tercapai, tenggat target 7 hari dan 1 hari lagi; kredit baru, pembayaran kredit, lunas, jatuh tempo 3 hari lagi / hari ini / terlambat; peringatan budget.
- Semua isi juga muncul sebagai notifikasi HP (permintaan pemilik). Saat aplikasi sedang terbuka, notifikasi HP tidak ditampilkan; lencana yang bertambah.
- Kanal Android: "Aktivitas keuangan" (suara biasa, ikut Jangan Ganggu) untuk catatan, setoran, pembayaran, kredit/target baru; "Pengumuman TaQue" dan "Pengingat kredit & target" memakai pola kanal yang tembus Jangan Ganggu seperti pengingat yang sudah ada. Budget tetap memakai kanal budget yang ada.
- Membuka tab menandai semua sebagai dilihat (lencana hilang); item belum dilihat tetap disorot selama tab terbuka.
- Pembuatan: satu titik pusat di pengait Prisma `withLiveSync` (sudah menangkap semua jalur: web, aplikasi, webhook WhatsApp, Dyna). Ditunda 1,5 dtk lalu dicek baris sumbernya masih ada (transaksi yang dibatalkan tidak menghasilkan notifikasi). Transaksi internal tidak dicatat sebagai pemasukan/pengeluaran: sumber SAVINGS, ASSET, CREDIT, dan ACCOUNT berkategori "Tabungan" (pemindahan tabungan lewat aset); setoran tabungan diwakili notifikasi tabungan. Transaksi yang dihapus ikut menghapus notifikasinya.
- Pengingat terjadwal: cron `app-reminder` (tiap menit) menjalankan pemindaian pada menit :00 pukul 08.00–20.00 WIB; `dedupeKey` unik per pengguna mencegah kiriman ganda. Notifikasi lebih tua dari 90 hari dibersihkan.
- Push: tipe data baru `notice` (aplikasi 1.5.x mengabaikannya). Budget tetap tipe `budget` supaya aplikasi lama tetap menampilkannya.

### Pengumuman admin
- Tab admin baru "Pengumuman" (web + aplikasi): judul (≤ 80) dan isi (≤ 1000), dikirim ke semua akun yang tidak dibekukan, masuk tab Notifikasi dan notifikasi HP. Daftar pengumuman terkirim dengan jumlah penerima dan yang sudah melihat; hapus = hilang dari semua kotak notifikasi.
- Banner "Konten situs" yang sudah ada tetap.

### Data
- `AppNotification` (app_notifications): userId, kind (ANNOUNCEMENT | TRANSACTION | SAVINGS | TARGET | CREDIT | BUDGET), title, body, target (dompet | target | kredit | budget | notifikasi), refId, dedupeKey, readAt, createdAt. Unik (userId, dedupeKey); indeks (userId, createdAt), (refId).
- `Announcement` (announcements): title, body, sentTo, createdBy, createdAt.
- Migrasi hanya menambah tabel; data lama tidak berubah.

### Dyna celengan
- Aplikasi: `dyna-celengan.glb` (animasi bawaan "Loncat_putar" 4 dtk, dua loncatan, koin) dirender Filament + gltfio Animator.
  - Animasi pembuka: Dyna loncat-putar dengan koin, tulisan "Selamat pagi/siang/sore/malam, {nama}!" + "Yuk, catat keuanganmu hari ini." (belum masuk: "Selamat datang di TaQue"). ± 2,6 dtk, ketuk untuk lewati, fallback logo jika 3D tidak jalan.
  - Dyna mengambang: model baru tanpa koin; diam melayang, diketuk = loncat-putar sekali.
- Web: `dyna-celengan-webjs.js` (`window.mountDyna`) dimuat malas; dipakai Dyna mengambang dan hero website utama. Versi HTML berisi kode yang sama, tidak dipakai langsung.
- Dyna di kartu Dompet dan halaman Chat tetap robot lama.

### Website utama
- Urutan baru: header → hero (unduh aplikasi jadi tombol utama, Dyna celengan) → keunggulan → tutorial bertahap (unduh APK → pasang → masuk → catat → target & budget → notifikasi & widget) dengan screenshot asli aplikasi dari akun contoh berdata palsu → fitur → aplikasi/web/WhatsApp → FAQ → masukan → ajakan akhir → footer.

### Legal
- Kebijakan Privasi dan Ketentuan Penggunaan ditulis ulang (web + aplikasi): tanpa nama perangkat lunak, database, atau penyedia; tetap menyebut secara umum bahwa sebagian fitur diproses mitra layanan tepercaya (kewajiban pemberitahuan UU PDP). Ada ringkasan di atas dan tanggal berlaku.

### Rilis
- Web: migrasi `add_app_notifications`, cadangkan DB dulu. Aplikasi 1.6.0 (versionCode 8), APK di /downloads/.
