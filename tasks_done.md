# 🟢 Agent 3: Completed Tasks (Task Selesai)

Dokumen ini mencatat seluruh task yang telah **SELESAI DIKERJAKAN** & terverifikasi berjalan 100% di produksi. Task berpindah ke file ini secara berurutan dari `tasks_in_progress.md`.

---

## 🔐 Phase 1: Authentication, Session & Security

### 🔧 [DONE-SEC-03] Perbaikan Stale JWT Loop & Audit UX Ganti PIN (`changePin` + `/change-pin`)
- **Status**: ✅ **COMPLETED & VERIFIED** (3 Desember 2026)
- **Akar Masalah Yang Ditemukan**:
  1. **Stale JWT Cookie Loop di Edge Middleware**: `middleware.ts` (`authConfig`) membaca `mustChangePin` dari cookie JWT lama dan tidak bisa membaca database, sehingga user yang baru berhasil ganti PIN tetap dipaksa balik ke `/change-pin` saat mencoba mengakses menu.
  2. **Validasi Tidak Terlihat & Input Ter-reset**: Form `/change-pin` sebelumnya hanya menampilkan error via toast singkat, tidak punya indikator syarat PIN secara langsung, tidak ada tombol lihat/sembunyikan PIN, dan input ter-reset oleh React `useActionState` saat gagal.
  3. **Spasi & Error Berulang**: Tidak ada `.trim()` pada input PIN dan string error identik tidak memicu ulang notifikasi.
- **Solusi Terimplementasi**:
  - Memindahkan penegakan kunci `mustChangePin` ke `app/(dashboard)/layout.tsx` (membaca langsung dari database) + `useSession().update()` saat sukses ganti PIN, serta mendukung `trigger === "update"` di `auth.ts`.
  - Mengekstrak helper bersama `lib/pin-policy.ts` (`evaluatePinPolicy`) agar aturan klien & server 100% sinkron.
  - Memperbarui `app/(dashboard)/change-pin/change-pin-client.tsx` dengan controlled inputs, tombol lihat/sembunyikan PIN (`Eye`/`EyeOff`), checklist aturan ISO 27001 real-time, indikator kecocokan konfirmasi PIN, dan alert error inline permanen.
- **File Referensi**: [lib/pin-policy.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/lib/pin-policy.ts), [auth.config.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/auth.config.ts), [auth.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/auth.ts), [app/actions/auth.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/auth.ts), [app/(dashboard)/change-pin/change-pin-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/change-pin/change-pin-client.tsx)

### 🔒 [DONE-SEC-02] Force Change Default PIN & Kebijakan PIN Kuat (Standar ISO 27001)
- **Status**: ✅ **COMPLETED & VERIFIED** (29 November 2026)
- **Masalah Yang Diatasi**:
  - User yang baru dibuat Admin atau baru di-reset PIN ke `123456` sebelumnya masih bisa langsung mengakses aplikasi menggunakan PIN default tanpa dipaksa mengganti PIN, dan user masih bisa memakai PIN lama atau kombinasi lemah.
- **Fitur & Solusi Terimplementasi**:
  1. **Flag `mustChangePin` (`prisma/schema.prisma`)**:
     - Kolom `mustChangePin Boolean @default(false)` pada model `User`.
     - Otomatis diset `true` saat Admin membuat akun baru (`createStoreUser`) maupun mereset PIN (`resetUserPin`).
     - Deteksi otomatis saat login (`auth.ts` `authorize`): jika user masih memakai PIN `123456`, otomatis menandai `mustChangePin = true`.
  2. **Penguncian Akses Middleware & Layout (`auth.config.ts`, `auth.ts`, `app/(dashboard)/layout.tsx`, `client-layout.tsx`, `components/sidebar.tsx`)**:
     - Selama `mustChangePin === true`, seluruh rute aplikasi diarahkan ke `/change-pin` dan menu navigasi sidebar dikunci kecuali `Ganti PIN` dan `Keluar`.
     - Segera setelah PIN diganti, `jwt` callback otomatis membaca ulang status dari database dan membuka seluruh menu.
  3. **Kebijakan PIN Kuat (`app/actions/auth.ts`)**:
     - PIN baru wajib minimal **6 digit angka** (`/^\d{6,}$/`).
     - Dilarang sama dengan PIN lama (`newPin === oldPin` maupun `bcrypt.compare(newPin, user.pin)`).
     - Dilarang memakai PIN lemah/umum (`123456`, `654321`, `000000`, `123123`, `112233`, atau angka berulang seperti `111111`).
- **File Referensi**: [prisma/schema.prisma](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/prisma/schema.prisma), [auth.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/auth.ts), [auth.config.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/auth.config.ts), [app/actions/auth.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/auth.ts), [app/(dashboard)/change-pin/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/change-pin/page.tsx)

### 📅 [DONE-SCHEDULE-01] Modul Jadwal Shift Fleksibel Per Toko (`/schedule`)
- **Status**: ✅ **COMPLETED & VERIFIED** (29 November 2026)
- **Fitur & Solusi Terimplementasi**:
  1. **Model Database `ShiftSchedule` (`prisma/schema.prisma`)**:
     - Terisolasi per toko (`storeId`), menyimpan `date` (`YYYY-MM-DD`), `shiftLabel` (`Pagi`, `Middle`, `Malam`, `OFF`, atau kustom), `customHours` (misal `09.00 - 16.30`), `assignedRole` (`Kasir` / `Pramuniaga`), dan `note` (catatan koordinasi).
     - Constraint unik `@@unique([storeId, userId, date])` mencegah duplikasi jadwal pegawai pada tanggal yang sama.
  2. **Server Actions & Koordinasi (`app/actions/schedule.ts`)**:
     - `getStoreScheduleData`, `upsertDaySchedule`, `copyWeekSchedule` (duplikasi pola 1 minggu ke minggu berikutnya), dan `getTodayAndTomorrowSchedule`.
     - Dapat dikelola oleh `super_admin`, `admin`, dan `cashier`; `pramuniaga` memiliki akses lihat.
     - Setiap perubahan jadwal existing otomatis mencatat `ActivityLog` dan mengirim `Notification` ke pegawai terkait & Admin toko agar tidak ada perubahan mendadak tanpa koordinasi.
  3. **Antarmuka Responsif Desktop & HP (`/schedule`)**:
     - Kartu ringkasan **Hari Ini** & **Besok** di bagian atas halaman dan di `/dashboard`.
     - Mode **Bulan** (grid 7 kolom Senin–Minggu), **Minggu**, dan **Agenda HP** (daftar kartu harian ramah layar ponsel).
     - Filter pegawai (`Semua Pegawai`, `Jadwal Saya`, atau per nama pegawai).
- **File Referensi**: [app/(dashboard)/schedule/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/schedule/page.tsx), [app/(dashboard)/schedule/schedule-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/schedule/schedule-client.tsx), [app/actions/schedule.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/schedule.ts)

### 👤 [DONE-USER-DEACTIVATE] Fitur Menonaktifkan Akses User Resign (Soft-Disable & Preservasi Relasional Data Historis)
- **Status**: ✅ **COMPLETED & VERIFIED IN PRODUCTION** (5 November 2026)
- **Masalah Yang Diatasi**:
  - Pegawai yang sudah resign/berhenti bekerja memerlukan penonaktifan akses login seketika tanpa boleh menghapus akun dari database (hard-delete merusak integritas relasional laporan shift, verifikasi, mutasi kas, absensi, dan jejak audit historis).
- **Fitur & Solusi Terimplementasi**:
  1. **Skema Database & Indeks**:
     - Penambahan kolom `isActive Boolean @default(true)` pada model `User` di `prisma/schema.prisma`.
     - Penambahan indeks gabungan `@@index([storeId, isActive])` untuk efisiensi kueri pemilahan user aktif vs nonaktif.
  2. **Proteksi Autentikasi & Session**:
     - Di `auth.ts` (`authorize`): Percobaan login dengan akun `isActive === false` otomatis ditolak dan dicatat ke `ActivityLog` dengan aksi `LOGIN_FAILED`.
     - Di `app/actions/auth.ts` (`authenticate`): Menampilkan pesan humanis: *"Akun Anda telah dinonaktifkan oleh administrator. Silakan hubungi admin toko."*
     - Di `auth.ts` (`jwt` callback): Saat refresh token dari database, jika user berstatus `isActive === false`, token mengembalikan `null` sehingga sesi aktif user yang sedang login langsung terinvalidasi seketika.
     - Di `lib/auth-guard.ts` (`getCurrentUser`): Jika user nonaktif, `getCurrentUser()` mengembalikan `null`, otomatis memblokir seluruh Server Action dan API route yang dilindungi `requireUser()` atau `requireAdmin()`.
  3. **Server Action Admin (`app/actions/admin.ts`)**:
     - `toggleUserActive(userId, targetActive)`:
       - Proteksi akun sendiri: Admin tidak dapat menonaktifkan akun miliknya sendiri.
       - Proteksi peran: Admin reguler tidak dapat menonaktifkan akun `super_admin`.
       - Proteksi ketersediaan toko: Super Admin tidak dapat dinonaktifkan jika merupakan satu-satunya Super Admin yang masih aktif di toko tersebut.
       - Jejak Audit Otomatis: Tercatat pada tabel `ActivityLog` (`action: "STATUS_CHANGE"`) lengkap dengan snapshot before/after.
     - `getStoreEmployeesShort()`: Dibatasi hanya mengembalikan pegawai aktif (`isActive: true`) untuk pemilihan penugasan baru.
  4. **Antarmuka Kelola Pengguna (`/admin/users`)**:
     - Header ringkasan menampilkan jumlah user aktif dan nonaktif (misal: *8 aktif · 2 nonaktif (resign)*).
     - Filter status baru: `Semua Status`, `Aktif Saja`, dan `Nonaktif (Resign)`.
     - Kolom tabel status baru dengan badge Upwork: `Aktif` (Emerald) dan `Nonaktif (Resign)` (Muted/Zinc).
     - Menu aksi per baris: Opsi *"Nonaktifkan Akun"* (ikon `UserX`) atau *"Aktifkan Kembali"* (ikon `UserCheck`).
     - Dialog konfirmasi aman: Mengedukasi admin bahwa seluruh data historis (shift, transaksi, absensi, log) **100% aman dan tidak dihapus**.
  5. **Integrasi Notifikasi Kenaikan Harga Modal**:
     - Notifikasi lonceng sistem pada `receipt-ai.ts` dan `api/products/import` kini hanya ditujukan kepada admin yang masih aktif.
- **File Referensi**: [prisma/schema.prisma](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/prisma/schema.prisma), [auth.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/auth.ts), [lib/auth-guard.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/lib/auth-guard.ts), [app/actions/admin.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/admin.ts), [app/(dashboard)/admin/users/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/users/page.tsx), [app/(dashboard)/admin/users/users-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/users/users-client.tsx)

### [DONE-AUTH-01] Perbaikan Logout Session, Invalidasi Cookie & Router Cache Clearance
- **Masalah Yang Diatasi**:
  - Pengguna menekan Logout dan berhasil ke halaman `/login`, tetapi ketika halaman `/login` di-refresh atau dinavigasi ulang, browser otomatis terlempar kembali ke Dashboard session toko sebelumnya.
- **Fitur & Solusi Terimplementasi**:
  - Penambahan `revalidatePath('/', 'layout')` pada server action `logOut()`.
  - Penambahan client-side logout handler dengan hard window location reset (`window.location.href = '/login'`) untuk mematikan dan menghapus Next.js Client Router Cache serta seluruh JWT session cookie.
  - Verifikasi login akun beda toko dijamin 100% bersih tanpa ada kebocoran session lama.
- **File Referensi**: [app/actions/auth.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/auth.ts), [components/sidebar.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/components/sidebar.tsx)

### 🛡️ [DONE-SEC-01] Security Hardening Hasil Audit Keamanan (19 Oktober 2026)
- **Masalah Yang Diatasi** (hasil audit, terverifikasi di kode):
  - Kritis: kasir/pramuniaga bisa menaikkan role-nya menjadi `super_admin` lewat `POST /api/auth/session` (JWT callback menerima `session.role` dari client).
  - Kritis: laporan shift dan entri transaksi/pengeluaran bisa diubah/dihapus oleh siapa saja (tanpa cek toko, pemilik, maupun status), termasuk laporan toko lain.
  - Kritis: `uploadReceipt` dan `addShiftSetting` bisa dipanggil tanpa login; upload menerima file apa pun (mis. `.html`).
  - Kritis: hash PIN seluruh pegawai (termasuk admin) ikut terkirim ke browser lewat `include: { user: true }`.
  - Kritis: `clockOut(id)` tanpa cek pemilik sehingga jam kerja & gaji bisa dimanipulasi.
  - High: admin bisa mengambil alih akun super_admin (ubah email/reset PIN); ubah/hapus data lintas toko (shift, presensi, laporan, item nota); kasir mengubah harga & stok; manipulasi nominal tagihan; `getPayrollRecap(1e300)` membekukan server; CSRF Google OAuth (`state` = storeId); endpoint publik barang kosong lintas toko; cron terbuka tanpa `CRON_SECRET`; token Google terkirim ke browser.
- **Fitur & Solusi Terimplementasi**:
  - Helper baru `lib/auth-guard.ts`: `requireUser`, `requireAdmin`, `assertSameStore`, `safeErrorMessage`, `SAFE_USER_SELECT`. Role & `storeId` dibaca ulang dari DB; JWT di-refresh dari DB tiap 5 menit; perubahan role dari client diabaikan.
  - Cek toko/pemilik/status di laporan shift, entri, presensi, shift, tagihan, scan nota AI, produk. Laporan `Submitted` tidak bisa kembali ke Draft; `Verified` terkunci.
  - Upload: wajib login, maks. 10 MB, deteksi tipe dari magic bytes (JPG/PNG/WEBP/HEIC).
  - Produk & import Excel khusus admin (UI ikut menyembunyikan tombol); import dibatasi 5 MB / 10.000 baris dan semua perubahan harga dicatat.
  - Tagihan: status di-allowlist, alokasi = nominal tagihan, tidak bisa batal lunas bila sudah di laporan Verified, hapus hanya admin/pembuat (selama belum lunas).
  - User management: allowlist role, hanya super_admin yang mengelola super_admin, minimal satu super_admin per toko.
  - Google OAuth `state` acak + cookie; sync Gmail dipindah ke `lib/flip-gmail-sync.ts`; cron fail-closed; endpoint publik wajib `storeId` cocok; `periodOffset` dibatasi ±120.
  - Pesan error mentah (`error.message`) tidak lagi dikirim ke client.
- **Verifikasi**: `tsc --noEmit` & `next build` lulus; uji end-to-end di DB dev lokal (login, presensi, laporan, verifikasi, produk) + uji eksploit (eskalasi role ditolak, tidak ada hash PIN/token di halaman, endpoint publik/cron/OAuth tanpa izin ditolak). PR [haydiru/Kasir-Pro#1](https://github.com/haydiru/Kasir-Pro/pull/1).
- **File Referensi**: [lib/auth-guard.ts](lib/auth-guard.ts), [auth.ts](auth.ts), [auth.config.ts](auth.config.ts), [app/actions/report.ts](app/actions/report.ts), [app/actions/bill.ts](app/actions/bill.ts), [app/actions/admin.ts](app/actions/admin.ts), [app/actions/upload.ts](app/actions/upload.ts), [lib/google-oauth-state.ts](lib/google-oauth-state.ts), [lib/flip-gmail-sync.ts](lib/flip-gmail-sync.ts)

### 📜 [DONE-AUDIT-01] Log Aktivitas Append-Only & Halaman Audit Trail (`/admin/audit-log`)
- **Masalah Yang Diatasi**: Tidak ada jejak siapa yang mengubah data. Model `AuditLog` lama hanya untuk laporan shift dan tidak pernah ditulis oleh kode; penghapusan data bersifat permanen tanpa bekas.
- **Fitur & Solusi Terimplementasi**:
  - Model baru `ActivityLog` (actor, role, aksi, entitas, ringkasan, nilai sebelum/sesudah, alasan) tanpa foreign key agar log tetap ada walau data dihapus.
  - `prisma/sql/20261019_activity_log.sql`: tabel + index + trigger yang menolak `UPDATE`/`DELETE`/`TRUNCATE`, `search_path` fungsi dikunci, dan RLS aktif (lolos Supabase Security Advisor).
  - Helper `lib/activity-log.ts`: `logActivity` (dalam transaksi yang sama dengan perubahan data), `logActivitySafe`, `pickChanges`, `sanitizeForLog` (membuang PIN/hash/token).
  - Log terpasang di login/logout/gagal login, user/role/PIN, laporan shift (buat/simpan/kirim/revisi + diff entri, hapus dengan snapshot penuh), verifikasi, tagihan, buku kas, kas kecil, produk & import, scan nota AI, presensi, pengaturan toko/shift, Google & Flip, supplier.
  - Halaman admin `/admin/audit-log` dengan filter tanggal, pengguna, entitas, aksi, ID data, serta detail sebelum/sesudah; menu "Log Aktivitas" di sidebar admin.
- **Catatan Deploy**: SQL wajib dijalankan sekali di database sebelum deploy (sudah dijalankan di Supabase production, 19 Okt 2026).
- **File Referensi**: [lib/activity-log.ts](lib/activity-log.ts), [app/actions/audit-log.ts](app/actions/audit-log.ts), [app/(dashboard)/admin/audit-log/page.tsx](app/(dashboard)/admin/audit-log/page.tsx), [prisma/sql/20261019_activity_log.sql](prisma/sql/20261019_activity_log.sql)

---

## 📦 Phase 2: Master Data Barang, AI Receipt Scanning & Price History Tracking

### [DONE-PROD-01] Master Data Barang, Import/Export Excel, Riwayat Kenaikan Modal & Ekstraksi Nota AI (GPT Luna)
- **Status**: ✅ **COMPLETED & VERIFIED IN PRODUCTION** (4 Oktober 2026)
- **Fitur & Solusi Terimplementasi**:
  1. **Master Data Barang (`/products`)**:
     - Database model `Product`: ID Barang (`itemCode`), Barcode (`barcode`), Nama Barang (`name`), Jumlah Stok (`stock`), Harga Modal (`costPrice`), Harga Jual (`sellingPrice`), Satuan (`unit`), Kategori (`category`). Multi-tenant per toko.
     - Antarmuka Upwork Emerald dengan pencarian nama/barcode/ID, kartu ringkasan aset stok, dialog tambah/edit barang satuan, dan kalkulator margin laba langsung.
  2. **Import & Export Excel (`xlsx`)**:
     - Endpoint `/api/products/export`: 1-klik unduh seluruh katalog barang toko dalam format Excel `.xlsx` rapi.
     - Endpoint `/api/products/import`: Membaca file Excel batch, membuat produk baru atau memperbarui produk yang ada.
     - Otomatis mendeteksi kenaikan harga modal saat import Excel dan mencatatnya ke audit trail.
  3. **Audit Trail Riwayat Kenaikan Harga Modal (`ProductPriceHistory`)**:
     - Model `ProductPriceHistory`: Menyimpan riwayat perubahan harga secara permanen (modal lama vs baru, jual lama vs baru, selisih Rp & %, sumber: Excel / Nota AI / Manual, dan foto nota bukti).
     - Modal timeline *"Riwayat Harga"* pada setiap barang untuk memantau fluktuasi harga tanpa pernah menimpa catatan lama.
  4. **Ekstraksi Nota Belanja AI via OpenRouter (`GPT Luna`)**:
     - Menggunakan model keluarga GPT Luna (`openai/gpt-6-luna` / `~openai/gpt-luna-latest`) dengan fallback vision API.
     - Mengekstrak baris barang, kuantitas, harga beli satuan, dan total belanja dari foto nota.
     - Algoritma pencocokan 3-tier (Barcode ➔ Nama Persis ➔ Fuzzy Match).
     - Jika harga modal naik: otomatis menandai peringatan dan mencatat riwayat harga.
     - Jika item tidak cocok / ragu-ragu: user dapat memilih barang database via dropdown pencarian atau menandai *"Belum Ada di Kasir"* / *"+ Tambah ke Data Barang"*.
     - Tombol konfirmasi cepat bagi kasir/admin: *"✓ Sudah Disesuaikan di Aplikasi Kasir"*.
  5. **Sakelar Fitur per Toko (Default: Nonaktif)**:
     - Field `Store.enableAiReceiptScan` (default `false`).
     - Diatur melalui sakelar interaktif di menu *Pengaturan Toko* (`/admin/store-settings`).
     - Saat nonaktif (default): upload foto nota pengeluaran bersifat opsional dan AI tidak membebani proses.
     - Saat aktif: upload foto nota belanja kasir menjadi wajib dan divalidasi sebelum laporan dikirim.
- **File Referensi**: [app/(dashboard)/products/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/products/page.tsx), [app/actions/product.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/product.ts), [app/actions/receipt-ai.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/receipt-ai.ts), [lib/openrouter.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/lib/openrouter.ts)

### [DONE-PROD-02] Polishing Tata Letak Master Data Barang & Integrasi Toolbar Responsif
- **Status**: ✅ **COMPLETED & VERIFIED** (16 Oktober 2026)
- **Fitur & Solusi Terimplementasi**:
  - Penataan ulang layout halaman `/products` menjadi single-row header bersih dengan status total varian barang.
  - Toolbar terpadu: Kolom pencarian responsif (nama/barcode/SKU), tombol Export Excel, Import Excel, dan "+ Tambah Barang" tersusun presisi dalam satu baris fleksibel.
  - State kosong (*empty state*) modern dengan ikon visual, penjelasan informatif, dan tombol aksi cepat import Excel.
  - Form dialog tambah & edit barang dengan kalkulasi margin keuntungan real-time dan badge kategori.
- **File Referensi**: [app/(dashboard)/products/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/products/page.tsx)

---

## 🎨 Phase 3: Frontend (Tampilan & Interaksi Halaman)

### 🎨 [DONE-UI-01] Redesign UI/UX KasirPro ke Estetika Modern Upwork (Emerald Palette, Layout Box & Pill Badges)
- **Status**: ✅ **COMPLETED & VERIFIED** (16 Agustus 2026)
- **Hasil Pekerjaan**:
  1. **Upwork Emerald Design System (`app/globals.css`)**: Mengganti aksen warna utama menjadi Upwork Emerald Green (`oklch(0.55 0.19 142)` / `#108a00` di light mode & `#14a800` di dark mode), kanvas bersih off-white (`oklch(0.982 0.002 120)`), dan radius `--radius: 0.875rem` (14px).
  2. **Navigasi & Header (`components/sidebar.tsx`, `components/topbar.tsx`)**:
     - Sidebar dengan emblem hijau emerald, rounded-xl navigation items dengan active indicator badge, dan user profile card box.
     - Topbar dengan pill status badge aktif, rounded-full icon controls, dan date header.
  3. **Dashboard Admin (`admin/dashboard/dashboard-client.tsx`)**:
     - Summary metrics dalam format Upwork layout box dengan border hairline `border-border/80` dan hover elevation.
     - Segmented pill switcher untuk filter rentang waktu (Hari Ini, 7 Hari, 30 Hari, 90 Hari, Tahun Ini, Semua).
  4. **Form Laporan Kasir (`cashier/report/page.tsx`)**:
     - Step-by-step layout box cards dengan badge numbering dan ikon kategori.
     - Interactive warning Flip banner bergaya capsule alert dengan 1-click `+ Gunakan`.
     - Live variance status pill yang adaptif terhadap hasil hitung fisik uang kasir.
  5. **Verifikasi Setoran Admin (`admin/verifications/verifications-client.tsx`)**:
     - Upwork Proposal layout cards dengan audit split-view, pill verification tags, dan tabel riwayat setoran terverifikasi.
  6. **Transaksi Flip (`admin/flip-transactions/flip-client.tsx`)**:
     - Upwork stat cards dan list table dengan status pill badges (`upwork-badge-emerald`, `upwork-badge-amber`, `upwork-badge-slate`).
  7. **Build Verification & Deployment**: Seluruh rute Next.js berhasil dikompilasi dengan `npm run build` tanpa error TypeScript.

### 🎨 [DONE-UI-02] Tata Letak Responsif Layar Medium (Tablet & Laptop Kecil, 19 Oktober 2026)
- **Masalah Yang Diatasi**: Sidebar 256px sudah tampil sejak lebar 768px, sehingga di tablet konten hanya ±512px: tombol filter terpotong, halaman bisa digeser ke samping, dan kartu ringkasan memotong teks hingga lebar 1280px.
- **Hasil Pekerjaan**:
  1. **< 1024px**: sidebar disembunyikan, dibuka lewat tombol menu (panel 256px, pas dengan isi).
  2. **1024–1279px**: sidebar menjadi *rail* ikon 72px (nama menu di tooltip, avatar & tombol PIN/keluar ditumpuk), konten melebar dari 768px ke 952px.
  3. **≥ 1280px**: sidebar penuh seperti sebelumnya.
  4. Dashboard Admin: kartu ringkasan 2 kolom sampai 1280px dan label boleh 2 baris (tidak lagi terpotong "…"); tombol mode grafik muat di ponsel.
- **Verifikasi**: Seluruh 23 halaman diukur otomatis di 768px & 1024px (0 elemen meluber, 0 teks terpotong), dicek ulang di 1280px dan 375px.
- **File Referensi**: [components/sidebar.tsx](components/sidebar.tsx), [app/(dashboard)/client-layout.tsx](app/(dashboard)/client-layout.tsx), [components/topbar.tsx](components/topbar.tsx), [app/(dashboard)/admin/dashboard/dashboard-client.tsx](app/(dashboard)/admin/dashboard/dashboard-client.tsx)

### 🎨 [DONE-BRAND-FAVICON] Penyelarasan Favicon & Brand Identity Toko Emerald Green
- **Status**: ✅ **COMPLETED & VERIFIED** (16 Oktober 2026)
- **Masalah Yang Diatasi**:
  - Favicon browser sebelumnya berbeda desain/warna dengan logo Storefront hijau emerald KasirPro yang ada di sidebar halaman beranda.
- **Hasil Pekerjaan**:
  - Menyelaraskan seluruh aset favicon: `app/icon.svg`, `public/icon.svg`, `public/favicon.ico`, dan `app/apple-icon.png`.
  - Menggunakan gradient Upwork Emerald Green (`#108a00` ke `#16a34a`) dengan lambang kanopi toko minimarket (storefront awning & door) bergaris putih bersih, identik dengan ikon sidebar aplikasi.
- **File Referensi**: [app/icon.svg](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/icon.svg), [public/icon.svg](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/public/icon.svg)

### [DONE-FE-01] Halaman Dashboard Kasir & Absensi Live (`/dashboard`, `/attendance`)
- **Fitur Terimplementasi**:
  - Tombol Quick Clock-In / Clock-Out dengan pilihan Shift (Pagi / Siang / Malam).
  - Upload Foto Selfie / Bukti Kehadiran ke Vercel Blob Storage.
  - Widget Status Kehadiran Live & Ringkasan Transaksi Digital Hari Ini.
  - Form Ganti PIN Kasir ([/change-pin](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/change-pin/page.tsx)).
- **File Referensi**: [app/(dashboard)/attendance/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/attendance/page.tsx)

### [DONE-FE-02] Halaman Form Laporan Shift Kasir (`/cashier/report`)
- **Fitur Terimplementasi**:
  - Form pengisian Modal Awal, Omzet POS Cash, dan Omzet POS Debit.
  - Pencatatan transaksi digital (Top Up / PLN / Pulsa) dengan verifikasi otomatis match Flip ID.
  - Pencatatan Pengeluaran Kasir dengan upload foto bukti kompresi Vercel Blob.
  - Perhitungan selisih kas fisik vs sistem secara real-time.
  - Pratinjau cetak struk termal ([/cashier/report/[id]/print](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/cashier/report/[id]/print/page.tsx)).
- **File Referensi**: [app/(dashboard)/cashier/report/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/cashier/report/page.tsx)

### [DONE-FE-03] Halaman Barang Kosong & Share Publik (`/empty-items`, `/share/empty-items/[storeId]`)
- **Fitur Terimplementasi**:
  - Catat barang kosong/stok habis oleh kasir/pramuniaga dengan foto produk.
  - Halaman publik share untuk supplier/bagian pembelian tanpa perlu login.
  - Filter kategori, status ketersediaan stok, dan pencarian cepat.
- **File Referensi**: [app/(dashboard)/empty-items/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/empty-items/page.tsx)

### [DONE-FE-04] Halaman Barang Retur Supplier - List & Card View (`/retur`)
- **Fitur Terimplementasi**:
  - Catat barang retur/rusak per supplier dengan Combobox Supplier.
  - Mode Tampilan List / Tabel Ringkas (Default) & Tampilan Kartu Grid.
  - Switcher mode tampilan (`List` ↔ `Kartu`).
  - Batch action massal (Kirim Semua, Selesaikan Semua, Hapus Massal via Floating Action Bar).
  - Transition status: `PENDING` -> `RETURNED` -> `RESOLVED` (dengan tombol Undo).
- **File Referensi**: [app/(dashboard)/retur/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/retur/page.tsx)

### [DONE-FE-05] Halaman Laporan Pengeluaran & Pemberian Dana (`/shopping-funds`)
- **Fitur Terimplementasi**:
  - Form pemberian kas kecil oleh Owner/Admin ke pegawai.
  - Form laporan pengeluaran operasional toko oleh pegawai dengan foto struk/nota.
  - Perbaikan Vercel Blob image upload ("no bucket error fixed").
  - Hak akses Super Admin untuk menghapus transaksi pengeluaran/pemberian dana.
- **File Referensi**: [app/(dashboard)/shopping-funds/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/shopping-funds/page.tsx)

### [DONE-FE-06] Halaman Admin Dashboard Analytics & Trend (`/admin/dashboard`)
- **Fitur Terimplementasi**:
  - Kartu **Omzet Hari Ini** (Real-time omzet khusus hari ini).
  - Kartu **Financial Summary** (Total Omzet Periode, Cash, Debit, Pengeluaran, Digital).
  - Filter Rentang Tanggal Preset: `Hari Ini`, `7 Hari`, `30 Hari`, `90 Hari`, `Tahun Ini`, `Semua (All Time)`.
  - Analisa **Weekday vs Weekend** (Penjualan Hari Kerja vs Akhir Pekan, Weekend Surge %, Pembayaran Cash vs Debit).
  - Rekomendasi Strategis Bisnis & Pola Konsumsi Masyarakat (Smart Analytics Engine).
  - Grafik Growth Penjualan dengan Toggle Mode: `Harian (Daily)`, `Per Minggu (Weekly)`, `Per Bulan (Monthly)`.
  - Tabel Peringkat Kasir (Leaderboard) dengan Kolom Baru **`Omzet Debit`** (Nominal & Persentase %), Omzet POS, Laba Digital, Produk Favorit, dan Akurasi Kas.
- **File Referensi**: [app/(dashboard)/admin/dashboard/dashboard-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/dashboard/dashboard-client.tsx)

### [DONE-FE-07] Halaman Admin Verifikasi Laporan & Transaksi Flip (`/admin/verifications`, `/admin/flip-transactions`)
- **Fitur Terimplementasi**:
  - Verifikasi laporan shift oleh admin/super admin, edit selisih fisik manual, serta memberikan catatan admin.
  - Log Transaksi Flip Webhook email dengan pencarian ID & penanganan fallback jika ID tidak cocok (menampilkan inputan asli kasir).
- **File Referensi**: [app/(dashboard)/admin/verifications/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/verifications/page.tsx)

### [DONE-FE-08] Halaman Admin Kelola Supplier, User, Cashflow & Setelan (`/admin/suppliers`, `/admin/users`, `/admin/cashflow`, `/admin/store-settings`)
- **Fitur Terimplementasi**:
  - Kelola Data Master Supplier & Import Excel Supplier.
  - Kelola User, Role (`super_admin`, `admin`, `cashier`, `pramuniaga`), dan Reset PIN.
  - Arus Kas (Cashflow Ledger) & Manajemen Saldo Kas Toko.
  - Setelan Profil Toko, Timezone, Jam Operasional, & Pengaturan Keuntungan Produk Digital.
- **File Referensi**: [app/(dashboard)/admin/suppliers/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/suppliers/page.tsx)

---

## ⚡ Phase 4: Integrasi Flip Webhook, Gmail Sync & Shift Window Filtering

### 🚀 [DONE-FLIP-SHIFT-WINDOW] Shift Timeframe Filtering & Anti-Duplicate Warning Transaksi Flip
- **Status**: ✅ **COMPLETED & VERIFIED IN PRODUCTION** (16 Agustus 2026)
- **Masalah Yang Diatasi**:
  - Transaksi Flip di luar jam kerja shift kasir muncul di banner peringatan.
  - Transaksi Flip yang sudah dilaporkan di shift lain tetap memicu warning sehingga berisiko terjadi pelaporan ganda (double-entry).
- **Fitur & Solusi Terimplementasi**:
  - Mengembangkan fungsi `getTZShiftRange` di `lib/utils.ts` untuk membatasi pencarian transaksi Flip tepat pada rentang jam mulai hingga jam selesai shift kasir berdasarkan zona waktu toko.
  - Menambahkan pengecekan eksklusi anti-duplikasi: Jika suatu ID Flip sudah pernah dilaporkan dalam shift manapun (`ShiftReport.digitalTransactions`), ID tersebut otomatis dikeluarkan dari query warning shift lain.
  - Menghilangkan false-positive warning dan menjamin data laporan tidak pernah tercatat ganda.
- **File Referensi**: [app/actions/flip.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/flip.ts), [lib/utils.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/lib/utils.ts)

### 🚀 [DONE-FLIP-PERF] Optimasi Kecepatan Sync Gmail Flip (3-Day Date Window & Parallel Chunking)
- **Status**: ✅ **COMPLETED & VERIFIED IN PRODUCTION** (25 Agustus 2026)
- **Masalah Yang Diatasi**:
  - Tombol sinkronisasi Gmail pada `/admin/flip-transactions` mengalami loading lama atau macet (*stuck*) karena memindai terlalu banyak riwayat email.
- **Fitur & Solusi Terimplementasi**:
  - Membatasi kueri Gmail API hanya pada 3 hari terakhir (`after:YYYY/MM/DD`).
  - Menggunakan teknik parallel chunk fetching (8 email per chunk) untuk mempercepat parsing data.
  - Menambahkan animasi loading spinner berputar (`RotateCw`) dan indikator status sinkronisasi.
  - Dilengkapi *safety auto-timeout* sisi klien (12 detik) agar interaksi tombol tidak membeku (*freeze*).
- **File Referensi**: [app/actions/flip-gmail.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/flip-gmail.ts), [app/(dashboard)/admin/flip-transactions/flip-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/flip-transactions/flip-client.tsx)

### 🚀 [DONE-BUG-05] Perbaikan Warning Transaksi Flip (Timeframe Query & Dynamic Interactive Matching)
- **Status**: ✅ **COMPLETED & VERIFIED** (16 Agustus 2026)
- **Hasil Pekerjaan**:
  1. **Akurasi Rentang Waktu Warning Flip**: Memperbaiki `getUnmatchedFlipForReport` di `app/actions/flip.ts` dan `verifications-client.tsx` agar menggunakan awal hari kalender lokal toko (`getTZDateRange(report.date, timezone).start` = 00:00:00 WIB).
  2. **Pencocokan Real-Time Dinamis & Tombol "+ Gunakan"**: Di halaman Laporan Kasir (`/cashier/report`), badge warning transaksi Flip yang belum diinput kini reaktif secara dinamis saat kasir mengetik/memasukkan ID Flip ke tabel. Dilengkapi tombol "+ Gunakan" untuk langsung memasukkan detail Flip ke tabel transaksi digital dengan 1 klik.
  3. **Penyelarasan Verifikasi Admin**: Menghubungkan seluruh transaksi Flip aktif pada tanggal shift terkait di `/admin/verifications` agar warning selisih Flip muncul akurat dan real-time.
  4. **Koreksi Typo & Bahasa Indonesia**: Memperbaiki typo seperti `"tebal di bawah"` ➔ `"tabel di bawah"`, standardisasi KBBI (`"Analisa"` ➔ `"Analisis"`).
- **File Referensi**: [app/actions/flip.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/flip.ts)

### 🚀 [DONE-PERF-02] Optimasi Kecepatan Hapus Instan Transaksi Flip (Optimistic UI Update & 1-Query Delete)
- **Status**: ✅ **COMPLETED & VERIFIED** (13 Agustus 2026)
- **Hasil Pekerjaan**:
  1. Menambahkan **Optimistic UI Removal** pada tombol "Hapus" tunggal maupun "Hapus Massal": baris tabel langsung hilang secara **instan (0ms)** saat diklik tanpa menunggu latency jaringan serverless Vercel.
  2. Memangkas query database server action `deleteFlipTransaction` dari 2x query (`findUnique` + `delete`) menjadi 1x direct query `deleteMany` berbasis `id` & `storeId`.
- **File Referensi**: [app/actions/flip.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/flip.ts)

### 🚀 [DONE-BUG-04] Penambahan Parser Email Flip Tipe "Pembelian ... berhasil" (Pulsa / PLN / Tagihan)
- **Status**: ✅ **COMPLETED & VERIFIED** (13 Agustus 2026)
- **Hasil Pekerjaan**:
  1. Menambahkan dukungan parser untuk tipe email Flip berformat **Pembelian** (`Pembelian Pulsa #... berhasil`) tanpa mengubah/mengganggu parser format terdahulu (`Transfer`, `ST...`, `FT...`).
  2. Ekstraksi otomatis dari tabel HTML email: `ID Transaksi`, `Produk`, `Nomor HP`, `Waktu Proses`, `Total Pembayaran`, `serviceType`.
  3. Menambahkan proteksi penyaringan subjek agar `pengisian ulang saldo` / `top up saldo` / `Flip Freedom` / `QRIS` tidak masuk ke tabel transaksi kasir.
- **File Referensi**: [app/actions/flip-gmail.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/flip-gmail.ts)

### 🚀 [DONE-SYNC-01] Cooldown Auto-Sync 1 Jam & Tombol Manual Sync Gmail Flip (`/admin/flip-transactions`)
- **Status**: ✅ **COMPLETED & VERIFIED** (09 Agustus 2026)
- **Hasil Pekerjaan**:
  1. Menambahkan batasan cooldown 1 jam (60 menit) untuk auto-sync Gmail pada server (`app/actions/flip-gmail.ts`) dan client (`localStorage`).
  2. Menambahkan tombol **"Sinkronkan Gmail"** manual dengan indikator animasi spinner (`RotateCw`) dan toast notification di halaman `/admin/flip-transactions`.
  3. Menampilkan status indikator jam waktu sync terakhir (*Terakhir sync: HH:mm*) pada bar filter.
- **File Referensi**: [app/(dashboard)/admin/flip-transactions/flip-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/flip-transactions/flip-client.tsx)

---

## 💰 Phase 5: Form Laporan Kasir, Verifikasi Admin & Arus Kas (Cashflow)

### [DONE-BUG-06] Laporan Kasir yang Sudah Dikirim Tiba-tiba Jadi Draft & Kosong (Insiden Family Mart, Shift Malam 18 Okt 2026)
- **Status**: ✅ **COMPLETED** (19 Oktober 2026)
- **Masalah Yang Diatasi**:
  - Halaman laporan kasir yang dibuka lebih awal (tab/perangkat kedua, atau tab yang dipulihkan browser) menyimpan state lamanya (sering masih kosong). Auto-save dari halaman itu menimpa laporan: status kembali ke `Draft`, semua nominal jadi 0, dan semua entri yang tidak ada di halaman itu dihapus permanen.
  - Mekanisme yang sama diam-diam menghapus entri yang ditambahkan pramuniaga selagi form kasir terbuka.
  - Auto-save yang sedang berjalan bisa balapan dengan tombol Kirim, dan foto nota pengeluaran dari form kasir tidak pernah tersimpan ke database.
- **Hasil Pekerjaan**:
  1. `saveCashierReport` mewajibkan versi laporan (`baseUpdatedAt`) yang menjadi dasar form; simpanan dari salinan lama ditolak dengan kode `REPORT_CONFLICT`.
  2. Laporan `Submitted` tidak bisa disimpan sebagai draft (hanya lewat Kirim/Revisi).
  3. Hanya entri yang diketahui form dan memang dihapus pengguna yang dihapus; entri dari pramuniaga/pembayaran tagihan tidak tersentuh. Edit/hapus entri dan pelunasan tagihan menaikkan versi laporan.
  4. Client: simpanan diantrekan (auto-save tidak pernah bertabrakan dengan Kirim), auto-save berhenti saat konflik dan muncul tombol **Muat ulang**; `createShiftReport` mengembalikan laporan lengkap.
  5. `receiptUrl` pengeluaran ikut tersimpan.
- **Verifikasi**: Uji dua tab di DB dev (tab basi ditolak, laporan tetap Submitted & utuh) dan uji entri pramuniaga saat form kasir terbuka (entri tetap ada, auto-save tetap jalan).
- **Catatan Data**: Entri laporan 18 Okt sudah terhapus permanen sebelum log aktivitas aktif, sehingga harus diisi ulang dari catatan kasir/daftar transaksi Flip. Mulai 19 Okt, setiap penghapusan entri tercatat lengkap di `ActivityLog`.
- **File Referensi**: [app/actions/report.ts](app/actions/report.ts), [app/(dashboard)/cashier/report/page.tsx](app/(dashboard)/cashier/report/page.tsx), [app/actions/bill.ts](app/actions/bill.ts)

### [DONE-BILL-MONEY] Pemulihan Field Uang Tagihan Diterima (`billMoneyReceived`)
- **Status**: ✅ **COMPLETED & VERIFIED IN PRODUCTION** (16 Agustus 2026)
- **Masalah Yang Diatasi**:
  - Field `billMoneyReceived` (Uang Tagihan Diterima) sempat tersembunyi pada refactor tampilan tertentu di halaman laporan kasir.
- **Hasil Pekerjaan**:
  - Mengembalikan field `billMoneyReceived` secara utuh pada **Seksi 1 (Info Shift & Modal)** serta perhitungan kas fisik di **Seksi 5 (Rekapitulasi Kas)**.
  - Memastikan data lama dan rumus kalkulasi setoran kasir tetap 100% konsisten dan tidak ada struktur formulir yang hilang tanpa izin.
- **File Referensi**: [app/(dashboard)/cashier/report/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/cashier/report/page.tsx)

### [DONE-CASHFLOW-01] Pemisahan Uang Tunai ke Verifikator vs Transfer Bank ke Rekening PT
- **Status**: ✅ **COMPLETED & VERIFIED IN PRODUCTION** (16 April 2026)
- **Fitur Terimplementasi**:
  - Memisahkan pencatatan setoran kasir: `toVerifierCash` (uang fisik yang diserahkan langsung ke supervisor/admin toko) dan `companyTransferAmount` (uang tunai kasir yang disetor via mesin setor tunai/transfer ke rekening bank perusahaan).
  - Integrasi pencatatan otomatis ke Buku Besar Kas Toko (`/admin/cashflow`).
  - Rekapitulasi saldo kas fisik operasional vs saldo kas rekening bank.
- **File Referensi**: [app/(dashboard)/admin/cashflow/cashflow-client.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/admin/cashflow/cashflow-client.tsx), [app/actions/cashflow.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/cashflow.ts)

### [DONE-NOTIF-01] Pusat Notifikasi Real-Time & Server Action Notifications
- **Status**: ✅ **COMPLETED & VERIFIED** (27 Juli 2026)
- **Fitur Terimplementasi**:
  - Halaman `/notifications` dengan antarmuka Upwork layout box, badge hitung notifikasi belum dibaca, dan filter status.
  - Server actions `getNotifications`, `markAsRead`, dan `markAllAsRead` di `app/actions/notifications.ts`.
  - Bell alert indicator di topbar yang menyala saat ada laporan baru atau selisih kas fisik.
- **File Referensi**: [app/(dashboard)/notifications/page.tsx](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/(dashboard)/notifications/page.tsx), [app/actions/notifications.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/notifications.ts)

---

## ⚙️ Phase 6: Backend & Database (Server Actions, API & Schema)

### [DONE-BE-01] Prisma Database Schema & Models (`prisma/schema.prisma`)
- **Fitur Terimplementasi**:
  - Model `User`, `Store`, `Attendance`, `ShiftReport`, `DigitalTransaction`, `Expenditure`, `FinancialAccount`, `FinancialTransaction`, `Notification`, `EmptyItem`, `StoreGoogleAuth`, `Bill`, `Supplier`, `ReturnedItem`, `EmployeeShoppingFund`, `EmployeeShoppingExpense`, `Product`, `ProductPriceHistory`, `ReceiptAiScan`, `ReceiptScannedItem`, `ShiftSetting`, `AuditLog`, `FlipWebhook`.
  - Relasi komprehensif, enum role & status, indexing pada `storeId`, `date`, dan `createdAt`.
- **File Referensi**: [prisma/schema.prisma](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/prisma/schema.prisma)

### [DONE-BE-02] Server Action Dashboard Analytics (`app/actions/dashboard.ts`)
- **Fitur Terimplementasi**:
  - `getAdminDashboardStats(startDate, endDate)`: Agregasi data omzet harian, mingguan, bulanan, weekday vs weekend, trend kasir, dan smart insight generator.
  - `todayOmzet` terpisah untuk memastikan kartu Omzet Hari Ini akurat dan bebas dari bias filter tanggal.
  - Penanganan all-time query (`rangeStart = new Date(0)`).
- **File Referensi**: [app/actions/dashboard.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/dashboard.ts)

### [DONE-BE-03] Server Action Retur Barang (`app/actions/retur.ts`)
- **Fitur Terimplementasi**:
  - `createReturnedItem`, `updateReturnedItemStatus`, `deleteReturnedItem`, `getReturnedItems`.
  - `bulkUpdateReturnedItemStatus` & `bulkDeleteReturnedItems` untuk operasi massal.
- **File Referensi**: [app/actions/retur.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/actions/retur.ts)

### [DONE-BE-04] API Integrasi Flip Gmail Sync & Storage (`app/api/cron/sync-flip-gmail`, `app/api/flip-email`)
- **Fitur Terimplementasi**:
  - Cron job otomatis membaca email Flip via Gmail API.
  - Extraction regex ID Flip, nominal, jenis transaksi, dan status.
  - Vercel Blob Image Upload API untuk pengeluaran & absensi.
- **File Referensi**: [app/api/cron/sync-flip-gmail/route.ts](file:///d:/Website/casir%20minimarket%20shift%20report/kasir-app/app/api/cron/sync-flip-gmail/route.ts)
