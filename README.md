# TaQue Web

Aplikasi Next.js untuk pengelolaan keuangan pribadi TaQue.

Pengunjung yang belum login akan melihat landing page di `/welcome` saat membuka
`/`. Setelah login, alamat `/` tetap membuka dashboard. Landing page menggunakan
logo terbaru dari `public/taque-logo.png`.

## Login Google

Login menerima akun Google terverifikasi. Setiap akun memiliki profil dan data
keuangan terpisah. Buat OAuth Client ID bertipe **Web application**
di Google Cloud Console, lalu tambahkan:

- Authorized JavaScript origin: `http://localhost:3000`
- Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`

Jika aplikasi OAuth masih berstatus **Testing**, tambahkan email pengguna lain
ke daftar **Test users** di Google Auth Platform. Untuk menerima semua akun
Google di luar daftar tersebut, ubah audiens aplikasi menjadi **In production**.

Isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` pada `.env.local`.
`GOOGLE_ALLOWED_EMAIL` bersifat opsional dan hanya digunakan untuk menautkan
data profil tunggal lama ke akun pemilik saat migrasi pertama; akun lain akan
mendapat profil baru yang terpisah.
Atur `ADMIN_EMAIL` di `.env.local` ke alamat akun yang diberi akses admin.
Jika kosong, tidak ada akun yang mendapat akses admin.
Isi `NEXTAUTH_SECRET` dengan nilai acak, misalnya hasil perintah:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Jangan mengirim atau memasukkan secret ke kode maupun chat. Buka
`http://localhost:3000/login` untuk masuk.

### Akun email dan verifikasi

Pendaftaran email mengirim kode verifikasi 6 digit sebelum akun dapat dipakai.
Masukkan kode dan buat kata sandi di halaman verifikasi; kode berlaku selama
30 menit dan maksimal 5 percobaan sebelum perlu meminta kode baru. Konfigurasikan
SMTP dan `NEXTAUTH_SECRET` di `.env.local`; contoh untuk Gmail:

```text
EMAIL_SERVER_HOST="smtp.gmail.com"
EMAIL_SERVER_PORT="465"
EMAIL_SERVER_USER="alamat-kamu@gmail.com"
EMAIL_SERVER_PASSWORD="GMAIL_APP_PASSWORD"
EMAIL_FROM="TaQue <alamat-kamu@gmail.com>"
```

Gunakan **App Password** Gmail (dengan verifikasi dua langkah aktif), bukan kata
sandi Gmail biasa. Setelah verifikasi email atau login Google pertama kali,
pengguna menyelesaikan onboarding tiga langkah: memilih tujuan, memasukkan
perkiraan pemasukan bulanan, lalu meninjau rekomendasi batas harian dan target
tabungan pertama. Perkiraan pemasukan disimpan terpisah dari transaksi dan bisa
diedit dari Profil. Login Google dengan alamat yang sama otomatis memakai profil
akun email tersebut.

Alamat yang ditetapkan pada `ADMIN_EMAIL` memiliki akses admin setelah masuk
melalui email terverifikasi atau Google. Buka `/admin` untuk melihat metrik
layanan, mengubah email, nama, pekerjaan, WhatsApp, atau menetapkan kata sandi
baru pengguna, membekukan/mengaktifkan akun, serta mengubah teks dashboard dan
pengumuman situs. Kartu **Pengaturan WhatsApp** membuka `/admin/whatsapp` untuk mengelola salam, pengingat, rekap, pengumuman, dan
kiriman Channel. Preferensi rekap harian personal tetap diatur oleh setiap
pengguna dari onboarding atau Profil. Rekap Channel hanya memuat total
pemasukan dan pengeluaran akun terpilih; pengaturan tidak langsung mengirim
pesan, dan bot harus menjadi admin atau pemilik Channel. Pengaturan fitur
penjadwal bot disinkronkan melalui webhook terautentikasi.
Pengguna dapat mengganti email dengan kode konfirmasi, mengganti kata sandi dari
Profil, atau mengatur ulang kata sandi memakai kode dari halaman login.
Foto profil dapat diunggah atau dihapus dari halaman Profil. Foto disimpan di
PostgreSQL; format JPEG, PNG, dan WebP didukung dengan ukuran maksimal 2 MB.
Pengguna dapat menghapus akun dan data terkait secara permanen melalui bagian
Akun & keamanan di Profil; konfirmasi email, kata `HAPUS`, serta kata sandi saat
ini (jika akun memilikinya) diperlukan.

## Basis Data PostgreSQL

Gunakan PostgreSQL lokal atau server melalui pgAdmin4 atau psql. Buat database bernama `taque`,
salin `.env.example` menjadi `.env.local`, lalu isi `DATABASE_URL`:

```text
postgresql://postgres:PASSWORD@localhost:54**/taque?schema=public
```

Setelah PostgreSQL tersedia:

```bash
npm run db:generate
npm run db:push
npm run dev
```

Jalankan kembali `npm run db:generate` dan `npm run db:push` setelah perubahan
skema Prisma saat pengembangan lokal, termasuk fitur admin, konten situs, kode
keamanan akun, foto profil, kuota harian Chat Dyna, estimasi pemasukan bulanan,
masukan dan saran pengunjung, serta pengaturan otomatisasi WhatsApp.

Untuk integrasi AI dan WhatsApp, isi `GEMINI_API_KEY`, `GEMINI_MODEL`,
`WA_BOT_WEBHOOK_URL`, `WA_WEBHOOK_SECRET`, dan `CRON_SECRET` pada `.env.local`.
Jangan commit atau kirim nilai secret tersebut ke komponen klien.

### Bot WhatsApp Dyna lokal

Jalankan bot di komputer yang sama dengan TaQue. Atur `WA_BOT_WEBHOOK_URL` ke
`http://localhost:3100/webhook` dan samakan `WA_WEBHOOK_SECRET` dengan
`TAQUE_WEBHOOK_SECRET` di `.env` bot. Di bot, atur `TAQUE_API_URL` ke
`http://localhost:3000`. Atur nomor pemilik dari bagian **WhatsApp Dyna** di
halaman Profil TaQue; endpoint memeriksa nomor pengirim terhadap profil sebelum
membaca atau menyimpan data, jadi `ALLOWED_NUMBERS` tidak perlu diubah untuk
perintah TaQue. Saat onboarding, pengguna yang memasukkan nomor WhatsApp akan
menerima salam sambutan dengan nama yang tersimpan di akun setelah bot terhubung.
Jika bot belum aktif, tekan tombol selesai onboarding atau simpan profil lagi
setelah bot dinyalakan untuk mencoba ulang.

Shortcut pesan WhatsApp: `kirim rekap`, `cek saldo`, `cek tabungan`,
`cek tagihan`, `cek saldo rekening`, `!taque aset`, dan `menu taque`. Pencatatan bisa langsung diminta, misalnya
`catat pengeluaran makan bakso 24000` atau `catat pemasukan gaji 200000`.

### Aset rekening dan pembacaan struk

Tambahkan saldo awal rekening bank atau e-wallet dari **Dompet → Aset**.
Transaksi pembelian dari rekening memengaruhi saldo aset dan laporan transaksi,
tetapi tidak mengubah saldo dompet. Tarik/setor tunai memindahkan saldo antara
rekening dan dompet; transfer antar rekening/e-wallet hanya mengubah kedua saldo
aset dan tidak dihitung sebagai pemasukan atau pengeluaran.

Scan struk tersedia di Chat Dyna dan melalui foto yang dikirim ke bot WhatsApp.
Keduanya memakai pembaca struk yang sama untuk pembelian, tarik/setor ATM,
transfer, isi saldo e-wallet, dan transfer masuk. Hasil selalu ditampilkan sebagai
draf; periksa detail dan akun sebelum menyimpan. Di WhatsApp, gunakan
`!taque simpan` untuk konfirmasi atau `!taque batal` untuk membatalkan. Jika ada
beberapa aset dengan bank yang sama, pilih nama aset dengan `!taque akun Nama Aset`.

Untuk rekap harian dan pengingat otomatis, panggil endpoint cron melalui scheduler
yang kamu kelola dengan header `x-cron-secret` berisi `CRON_SECRET`. Jalankan
endpoint rekap harian setiap menit; endpoint hanya memproses pengguna yang waktu
rekapnya cocok dengan waktu saat itu. Pengaturan admin dapat menjeda salam,
pengingat utang/piutang dan tagihan rutin, rekap mingguan, evaluasi target bot,
promosi Channel, serta pengumuman. Pilihan rekap personal harian dan pengingat
umum tetap dimiliki masing-masing pengguna. Semua batas hari, tampilan tanggal,
dan waktu rekap menggunakan WIB (`Asia/Jakarta`). Bot WhatsApp harus sudah
berjalan dan terhubung agar pesan dapat dikirim.

## Hosting di VPS dengan domain

Panduan ini mengasumsikan VPS Ubuntu/Debian dengan akses SSH dan satu domain.
Jika server menggunakan Windows, langkah perintah dan pengelolaan prosesnya
berbeda.

### Jika memakai aaPanel

aaPanel sudah mengelola Nginx untuk domain dan HTTPS. Jangan pasang Caddy
berbarengan pada port `80`/`443`; gunakan menu **Website** aaPanel sebagai
reverse proxy ke aplikasi Next.js. Jalankan perintah instalasi melalui
**Terminal** aaPanel atau SSH. Untuk VPS TaQue saat ini, web dikelola oleh
systemd dengan unit `taque-web`; jangan jalankan web yang sama lewat PM2 atau
plugin Node.js aaPanel secara bersamaan. Bot WhatsApp merupakan proses terpisah.

Pasang Node.js 24 LTS melalui pengelola Node.js aaPanel atau sumber tepercaya.
Pasang PostgreSQL melalui plugin yang tersedia atau SSH. pgAdmin4 boleh tetap
dijalankan dari komputermu; untuk keamanan, akses PostgreSQL melalui SSH tunnel
dan jangan membuka port `5432` ke internet.

#### Status VPS TaQue

Source berada di `/www/wwwroot/taque-web`, database PostgreSQL `taque` memakai
pengguna khusus `taque_app`, dan web berjalan sebagai layanan systemd
`taque-web`. `https://taque.my.id` sudah aktif dengan sertifikat Let's Encrypt;
HTTP dan `www` diarahkan ke HTTPS, sementara aplikasi tetap hanya mendengarkan
di `localhost:3000`. Certbot menangani pembaruan sertifikat otomatis. Google
OAuth, SMTP, dan Gemini sudah dikonfigurasi di environment produksi; endpoint
NextAuth sudah mendeteksi provider Google. SMTP dan Gemini belum diuji dengan
pengiriman email atau permintaan API. Bot WhatsApp sudah dipasang terpisah di
`/home/ubuntu/apps/taque-whatsapp` dan dikelola systemd melalui
`taque-whatsapp`, tetapi akun WhatsApp belum dipasangkan. Perbaikan dependency
dan QR preview sudah tersedia di repo lokal; VPS perlu menerima file bot terbaru
dan lolos `npm audit --omit=dev` sebelum pairing. Database baru masih kosong
dan belum berisi data dari database lokal.

### 1. Arahkan domain ke VPS

Untuk domain TaQue, record berikut sudah aktif. Saat memakai domain lain,
buat record serupa di panel DNS:

- Record `A` untuk host `@` menuju IP VPS Anda (`taque.my.id`).
- Record `CNAME` untuk host `www` menuju `taque.my.id`.
- Record `AAAA` hanya jika VPS memiliki IPv6 publik yang sudah dikonfigurasi.

Di menu **Security/Firewall** aaPanel, izinkan SSH dan port web `80` serta
`443`. Jangan membuka PostgreSQL `54**` atau port aplikasi/bot `3000`, `3100`,
dan `3101` ke internet. Setelah DNS mengarah ke VPS, tambahkan domain utama dan
`www` pada menu **Website** aaPanel.

### 2. Siapkan server dan PostgreSQL

Pastikan Node.js 24 LTS, npm, PostgreSQL, dan pengelola proses tersedia. TaQue
memerlukan Node.js `20.9` atau lebih baru. Buat database dan pengguna
PostgreSQL khusus aplikasi; batasi PostgreSQL agar hanya menerima koneksi lokal
jika web dan database berada di VPS yang sama.

```sql
CREATE USER taque_app WITH PASSWORD 'GANTI_DENGAN_PASSWORD_KUAT';
CREATE DATABASE taque OWNER taque_app;
```

Jika password berisi karakter khusus, URL-encode password tersebut di
`DATABASE_URL`.

### 3. Pasang dan konfigurasi TaQue

Clone repository TaQue dan repository bot ke direktori terpisah di server.
Di folder TaQue, pasang dependency dan buat `.env` berdasarkan `.env.example`.
Prisma membaca `.env`; batasi izin file agar hanya pengguna layanan yang bisa
membacanya. Sebelum domain siap, `NEXTAUTH_URL` tetap `http://localhost:3000`
untuk staging lokal. Setelah domain dan HTTPS aktif, ubah ke
`https://DOMAIN_KAMU`, lalu restart layanan. Isi setidaknya:
`DATABASE_URL`, `NEXTAUTH_SECRET`, `ADMIN_EMAIL`, konfigurasi SMTP, dan OAuth
Google jika metode login tersebut akan digunakan. Atur juga `GEMINI_API_KEY`
jika fitur AI akan dipakai.

Untuk login Google, tambahkan origin `https://DOMAIN_KAMU` dan redirect URI
`https://DOMAIN_KAMU/api/auth/callback/google` di Google Cloud Console.
Untuk pendaftaran email, siapkan SMTP yang bisa mengirim email dari VPS.

Di `.env`, atur `WA_BOT_WEBHOOK_URL` ke
`http://localhost:3100/webhook`. Samakan `WA_WEBHOOK_SECRET` dengan
`TAQUE_WEBHOOK_SECRET` di `.env` bot, dan isi `CRON_SECRET` dengan nilai acak
yang hanya diketahui server dan scheduler. Jangan commit atau membagikan file
env maupun nilainya.

Jalankan perintah berikut di folder TaQue:

```bash
npm ci
npm run db:generate
npm run db:push
npm run build
```

`db:push` menyelaraskan skema Prisma dengan database. Buat backup database
sebelum menjalankannya pada database berisi data; jangan gunakan opsi
`--accept-data-loss` tanpa meninjau dampaknya.

### 4. Jalankan web dan bot terus-menerus

Di VPS TaQue saat ini, systemd menjalankan web dan memastikan layanan hidup
kembali setelah reboot:

```bash
sudo systemctl status taque-web
sudo systemctl restart taque-web
journalctl -u taque-web -f
```

Jika menyiapkan server baru, pilih satu pengelola proses saja. Untuk PM2,
perintah web-nya adalah:

```bash
pm2 start npm --name taque-web -- run start
```

Di VPS TaQue, web dan bot masing-masing dikelola systemd. Periksa layanan bot
dan terapkan pembaruan bot tanpa menimpa konfigurasi atau sesi privat:

```bash
cd /home/ubuntu/apps/taque-whatsapp
sudo systemctl stop taque-whatsapp
npm ci
npm audit --omit=dev
sudo systemctl start taque-whatsapp
sudo systemctl status taque-whatsapp
```

Sebelum perintah tersebut, unggah `index.js`, `package.json`,
`package-lock.json`, dan `src/services/qrPreview.js` yang sudah diperbarui ke
folder bot melalui aaPanel File Manager atau SFTP. Jangan unggah `.env` dari
komputer lokal dan jangan menimpa `.env`, `session/`, `state/`, atau
`data.sqlite` yang ada di VPS. Pastikan audit menampilkan `found 0
vulnerabilities` sebelum menghubungkan akun.

Untuk menampilkan QR dengan jelas tanpa membuka port publik, dari komputer
jalankan tunnel SSH berikut dan biarkan terminal terbuka:

```bash
ssh -N -L 3102:localhost:3102 ubuntu@IP_VPS_ANDA
```

Buka `http://localhost:3102` pada browser komputer, lalu di ponsel pilih
**WhatsApp > Perangkat tertaut > Tautkan perangkat** dan scan QR. Jangan bagikan
QR atau membuka port `3102` di firewall. Periksa log koneksi dengan
`sudo journalctl -u taque-whatsapp -f`.

Untuk instalasi baru yang memang memilih PM2 (bukan VPS TaQue saat ini), jalankan
bot satu kali:

```bash
pm2 start index.js --name taque-whatsapp
pm2 save
pm2 status
```

### 5. Atur reverse proxy dan HTTPS di aaPanel

Reverse proxy dan HTTPS TaQue sudah dikonfigurasi pada Nginx aaPanel. Jangan
membuat proxy kedua untuk domain yang sama. Langkah berikut berlaku untuk
instalasi domain baru.

Di **Website**, buka pengaturan domain lalu tambahkan reverse proxy ke:

```text
Target: http://localhost:3000
```

Simpan perubahan Nginx melalui aaPanel. Setelah DNS domain mengarah ke VPS,
buka pengaturan **SSL** situs di aaPanel, terbitkan sertifikat Let's Encrypt,
dan aktifkan pengalihan HTTPS. Jangan membuat reverse proxy langsung ke port
`3100` atau `3101`; komunikasi bot dengan TaQue memakai alamat lokal.

### 6. Jadwalkan rekap dan pengingat

Gunakan menu **Cron** aaPanel atau scheduler tepercaya untuk mengirim request
`POST` ke `http://localhost:3000/api/cron/daily-recap` setiap menit. Kirim juga
request `POST` ke `http://localhost:3000/api/cron/wa-reminder` sekali sehari. Keduanya
memerlukan header `x-cron-secret` dengan nilai yang sama seperti `CRON_SECRET`.
Simpan secret di konfigurasi scheduler yang terlindungi, bukan di repository
atau URL. Waktu rekap dan pengingat mengikuti WIB (`Asia/Jakarta`).

Untuk rekap WhatsApp mingguan, jadwalkan `POST` ke
`http://localhost:3000/api/cron/weekly-recap` setiap Senin mulai pukul 08.00 WIB
dengan header `x-cron-secret` yang sama. Rekap memakai preferensi rekap akun dan
mengirim pengeluaran minggu sebelumnya, kategori terboros dibanding minggu sebelumnya,
sisa kontrol anggaran, serta streak pencatatan.

TaQue juga menyediakan manifest PWA dan antrean transaksi manual saat offline.
Antrean disimpan lokal per akun dan disinkronkan dengan ID unik saat koneksi pulih;
pengeluaran yang melewati limit tidak dipaksakan masuk dan perlu diperiksa di web.
Limit kategori disarankan dari rerata pengeluaran 14 hari. Pola rutin disarankan
setelah transaksi dengan deskripsi dan kategori serupa muncul pada bulan berbeda;
jadwal hanya mengirim pengingat WhatsApp pada tanggal terpilih, tidak membuat atau
membayar transaksi otomatis.
Template target membantu mengisi nama dan kategori. Alokasi tabungan otomatis
berjalan saat transaksi pemasukan berhasil dicatat dan dibatasi oleh nominal
pemasukan serta sisa target.
Setelah pembaruan skema, cadangkan database lalu jalankan `npm run db:push` dan
`npm run db:generate` sebelum membangun ulang web.

### 7. Periksa dan rawat layanan

Setelah domain dan HTTPS aktif, buka `https://DOMAIN_KAMU`, coba daftar/login,
pastikan email verifikasi sampai, lalu tes dashboard dan fitur WhatsApp.
Periksa web dengan `sudo systemctl status taque-web` dan
`journalctl -u taque-web`; periksa bot dengan
`sudo systemctl status taque-whatsapp` dan
`sudo journalctl -u taque-whatsapp`. Cadangkan PostgreSQL serta folder sesi WhatsApp
secara berkala dan simpan backup di lokasi terpisah yang aksesnya dibatasi.
Setelah perubahan kode, build ulang TaQue dan restart pengelola proses web yang
dipilih.
