# Koordinasi Pelayan Ibadah — GKT Sinai Batu

Next.js 14 (App Router) · TypeScript · Tailwind · Prisma (SQLite dev) · sesi JWT httpOnly (jose) · bcryptjs.

## Menjalankan
```bash
npm install
# isi AUTH_SECRET di .env  (openssl rand -base64 32)
npm run db:push      # buat tabel
npm run db:seed      # admin + 3 PIC contoh
npm run dev          # http://localhost:3000
```
Akun contoh: `admin` / `Ganti-Saya-123` (ubah lewat SEED_ADMIN_PASSWORD), `pic.ku1` & `pic.ku2` / `PicSinai123`, `pic.lama` (nonaktif).
**Ganti semua sandi contoh sebelum dipakai sungguhan.**

## Struktur
- `prisma/schema.prisma` — skema SEMUA fase (akun, pelayan, jadwal, tukar, notifikasi, latihan, setlist, kehadiran)
- `src/lib/` — db, token (edge-safe), session, auth guard, konstanta
- `src/middleware.ts` — melindungi /dashboard & /admin (rute publik /setlist nanti di luar matcher)
- `src/app/login` — halaman masuk + kunci 15 menit setelah 5x salah
- `src/app/(app)` — area login: layout sementara, dashboard, `admin/users` (CRUD akun PIC)

## Fase 2
- Sidebar + topbar + laci notifikasi (`src/components`, `src/app/(app)/layout.tsx`); notifikasi per akun (`src/lib/notify.ts` → `notifyAll`).
- `/pelayan`: tabel + filter, tambah/ubah (multi-peran, WA otomatis 628…, tes chat), import/export/template Excel.
- Setelah menarik pembaruan: `npm install` lalu `npm run db:seed` (data contoh pelayan & notifikasi hanya diisi bila masih kosong).

## Fase 3 — Jadwal Ibadah
- `/jadwal-bulanan`: matriks per tanggal & sesi (KU 1 / KU 2) dengan navigasi bulan, **Import Excel**, **Export Excel** (sheet "Matriks" + sheet "Data" yang bisa diimpor ulang), **Export PNG**, dan **+ Jadwal Baru**. Kolom tanggal yang belum punya jadwal punya tautan "+ Buat".
- `/jadwal-ibadah`: daftar jadwal per pekan (tanggal, tema & warna stola, pembicara, jumlah petugas, indikator slot belum terdaftar) dengan aksi **Lihat / Ubah / Hapus**.
- `/jadwal-ibadah/baru` & `/jadwal-ibadah/[id]/ubah`: form info liturgi + penugasan (Pembicara, Liturgis, Singer dinamis, Pemusik dinamis, Penyambut ×4, Kolektan ×4, Multimedia, Soundman, Penatua, PIC). Dropdown mengikuti Data Pelayan aktif (yang sesuai peran tampil lebih dulu).
- **Detektor bentrok**: pelayan yang sama di dua posisi pada tanggal + sesi yang sama ditandai kuning di form (langsung saat memilih), halaman detail, daftar, dan matriks. Jadwal tetap bisa disimpan.
- `/jadwal-ibadah/[id]`: tombol **Ganti / Tukar** per petugas (wajib catatan alasan), riwayat tercatat di `SwapLog`.
- Setiap tambah / ubah / hapus jadwal, pergantian pelayan, ganti PIC, dan import memanggil `notifyAll` (Fase 2) → muncul di Laci Notifikasi.
- Berkas baru: `src/lib/schedule*.ts` (logika, DB, Excel, import), `src/components/{ServiceForm,ServantOptions,MonthNav,DeleteButton,ExportPng}.tsx`.
- Skema database tidak berubah dari Fase 2 (model `Service`, `Assignment`, `SwapLog` sudah ada), jadi cukup `npm run db:seed` untuk memuat 4 jadwal contoh Desember 2026 (13 & 20 Des, KU 1 & KU 2). Seed bersifat tambah-saja dan aman diulang. Jadwal 20 Des KU 1 sengaja memuat satu contoh bentrok (Yesaya Santoso = Singer 2 + Guitar).
- Format impor: satu baris per ibadah — Tanggal, Sesi, Jam, Tema, Warna Stola, Ayat, Introitus, PHB, Keterangan, Pembicara, Liturgis, Singer, Keyboard, Guitar, Bass, Drum, Penyambut, Kolektan, Multimedia, Soundman, Penatua, PIC. Beberapa nama dipisah koma; nama harus sama dengan Data Pelayan (sapaan boleh dihilangkan).

---

## Fase 4 — Reminder Latihan, Setlist Publik, Dashboard

- **Reminder & Setlist** (`/reminder-setlist`, dulu `/reminder`): pilih jadwal ibadah (pelayan terisi otomatis), atur sesi latihan (default Rabu 18.30 & Sabtu 16.00 WIB), dan susun daftar lagu (judul, nada dasar, link YouTube, audio MP3/M4A ≤ 15 MB, lirik & chord). Setiap setlist yang disimpan mendapat 1 link publik unik `/setlist/[slug]`.
- **Halaman publik** `/setlist/[slug]` (tanpa login): info ibadah, jadwal latihan, daftar pelayan, pemutar YouTube/audio, dan kontrol transpose `-`/`+` untuk nada & chord. RSVP "Hadir Latihan & Ibadah" dan "Ajukan Pengganti" hanya bisa dipakai oleh pelayan yang terdaftar di ibadah tersebut, dan notifikasinya masuk ke Laci Notifikasi Super Admin dan PIC ibadah.
- **Pesan WhatsApp**: tombol "Salin Teks WA" dan "Kirim ke WhatsApp" dengan info ibadah, jadwal latihan, link setlist, dan pelayan bertugas.
- **Dashboard** (`/dashboard`): jadwal Minggu terdekat (KU 1 & KU 2 dengan status kelengkapan), jadwal latihan terdekat, tautan cepat setlist minggu ini, dan statistik bulan berjalan.

### Catatan teknis
- Audio disimpan di `public/uploads/audio` dan disajikan lewat `src/app/uploads/audio/[name]/route.ts` (mendukung HTTP Range agar seek di iOS/Safari berfungsi).
- Transpose audio MP3 memakai `playbackRate`, sehingga tempo ikut berubah. Transpose tanpa mengubah tempo membutuhkan pustaka pitch-shifting (mis. SoundTouchJS).
- Transpose video YouTube hanya mengubah tampilan nada & chord (iframe lintas-origin tidak bisa diproses audionya).
- Set `APP_URL` (mis. `https://gkt.example.org`) agar link publik di pesan WA memakai domain yang benar.
- Seed menambahkan 1 setlist contoh (5 lagu) untuk KU 1, 13 Desember 2026. **Link YouTube di seed adalah placeholder `GANTI_LINK_n`** dan halaman publik menampilkan "Video belum tersedia" sampai diganti lewat menu Reminder & Setlist. Lirik contoh bersifat orisinal dan singkat; ganti dengan lirik resmi.
