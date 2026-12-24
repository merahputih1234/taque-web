# Edit riwayat dompet/aset, popup, logo, animasi masuk, tombol unduh

Disetujui pemilik 2026-12-24 ("iya setuju, lanjutkan semuanya").

## Intent
- Catatan uang yang menyentuh aset (pemasukan/pengeluaran rekening, dompet ↔ aset, aset ↔ aset) bisa diedit dan dihapus dari web dan aplikasi, dan saldo aset/dompet selalu ikut benar.
- Aplikasi terasa lebih rapi: popup Dyna tanpa strip hitam, ikon besar, animasi masuk yang hidup.
- Pengunjung web utama bisa mengunduh APK.

## Approaches (edit riwayat)
1. **Kolom penghubung di asset_transfers (dipilih).** `transactionId` (1:1 ke transaksi dompet) dan `groupId` (dua kaki pindah antar aset). Edit dan hapus dihitung ulang dari efek lama → efek baru dalam satu transaksi Serializable. Catatan lama dihubungkan lewat backfill kecocokan persis.
2. Cocokkan saat edit tanpa kolom baru: rapuh (jumlah/waktu bisa kembar), tidak ada jaminan 1:1.
3. Larang edit, hanya hapus dan catat ulang: tidak memenuhi permintaan.

## Aturan
- Jenis entri: ACCOUNT_INCOME, ACCOUNT_EXPENSE (transaksi source ACCOUNT + transfer), WALLET_TO_ASSET, ASSET_TO_WALLET (source ASSET + transfer), BETWEEN (dua transfer satu groupId).
- Efek jumlah X: ACCOUNT_INCOME aset +X; ACCOUNT_EXPENSE aset −X; WALLET_TO_ASSET aset +X, dompet −X; ASSET_TO_WALLET aset −X, dompet +X; BETWEEN asal −X, tujuan +X.
- Edit = efek(baru) − efek(lama). Hapus = −efek(lama). Saldo aset tidak boleh minus; dompet yang berkurang harus cukup. Ditolak dengan pesan jelas.
- Yang bisa diubah: jumlah, tanggal, catatan; kategori hanya untuk ACCOUNT_*. Jenis dan aset tidak bisa diubah (hapus lalu catat ulang).
- Catatan yang tidak terhubung (lama tak cocok, atau tabungan ↔ aset) tetap terlihat tapi terkunci: 409.
- PATCH transaksi SAVINGS/CREDIT selain isRead ditolak (aplikasi dan API sebelumnya bisa mengubah jumlah tanpa menyentuh tabungan/kredit).
- Hapus ACCOUNT lewat jalur rebalance (dulu saldo rekening tidak dikembalikan).

## Permukaan
- API: PATCH/DELETE `/api/transactions/[id]` meneruskan ACCOUNT/ASSET ke rebalance. Baru: GET `/api/assets/[id]/history` (≤50 terbaru, dengan `editable`, `kind`, `category`) dan PATCH/DELETE `/api/assets/transfers/[id]`. Transaksi di dashboard dan daftar transaksi membawa `assetLinked`.
- Web: tombol "Riwayat" di tiap aset → modal riwayat → modal edit/hapus. Modal transaksi Dompet: Edit untuk ACCOUNT yang terhubung (tanpa pilihan Tipe).
- Aplikasi: sama dengan web (tombol Riwayat di kartu Aset, sheet riwayat, sheet edit); EditDraft mengizinkan ACCOUNT terhubung.

## Lainnya
- Popup: tema dasar Material NoActionBar translucent, status/nav bar transparan dan digambar app.
- Ikon: adaptive icon (Android 8+), foreground hexagon saja memenuhi zona aman, latar putih; PNG lama tetap untuk Android 7.
- Animasi masuk: core-splashscreen (ikon di latar ungu, tanpa kilatan putih), lalu intro Compose ±1,2 dtk hanya saat cold start: gradasi ungu seperti hero web, hexagon membesar dengan pegas dan sedikit putaran, cincin cahaya berdenyut, "TaQue" naik dan memudar masuk. Dilewati bila animasi sistem dimatikan.
- Web /welcome: tombol "Unduh aplikasi Android" di hero dan CTA bawah; URL/versi dari env ANDROID_APK_URL/ANDROID_VERSION_NAME, disembunyikan bila env kosong.
- APK 1.5.1 (kode 7). Migrasi DB produksi dan deploy hanya setelah "iya" pemilik.

## Non-goals
Mengubah jenis/aset entri; mengedit tabungan ↔ aset; iPhone.
