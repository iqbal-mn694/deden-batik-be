# Backend Batik Deden

Backend RESTful API untuk sistem penjualan dan penyimpanan data **Batik Deden** (Dicoding Backend Project). Dibangun dengan **Node.js**, **Express.js**, dan **PostgreSQL**, terintegrasi dengan layanan AI internal (FastAPI) untuk prakiraan permintaan dan ringkasan insight.

---

## Prasyarat

Pastikan perangkat sudah terinstal:

- **Node.js** v18 atau lebih baru
- **npm** v9 atau lebih baru
- **PostgreSQL** v14 atau lebih baru
- *(Opsional)* Layanan AI internal (FastAPI) untuk fitur `/forecast` dan `/summary`

---

## Instalasi

### 1. Clone repository

```bash
git clone https://github.com/kashizuki/backend-batik-deden.git
cd backend-batik-deden
```

### 2. Install dependensi

```bash
npm install
```

### 3. Konfigurasi variabel lingkungan

Salin file contoh dan isi nilainya:

```bash
cp .env.example .env
```

Buka `.env` lalu sesuaikan setiap variabel:

```env
PORT=
HOST=

PGUSER=
PGPASSWORD=
PGHOST=
PGDATABASE=
PGPORT=

JWT_SECRET=
JWT_EXPIRES_IN=8h

DATABASE_URL=
NODE_ENV=
FRONTEND_URL=
CORS_ORIGIN=

# Prediksi (ML service LSTM, endpoint /api/v1/predict). Tanpa slash di akhir.
AI_SERVICE_URL=
AI_SERVICE_KEY=
# Ringkasan insight (layanan Gemini, endpoint /summary). Kosong = ikut AI_SERVICE_URL/AI_SERVICE_KEY.
AI_SUMMARY_URL=
AI_SUMMARY_KEY=

# Hanya untuk database dev lokal: set true agar npm run seed-dummy dapat berjalan
# ALLOW_DUMMY_SEED=true
```

> **Catatan:** Server akan berhenti (`process.exit(1)`) jika variabel `JWT_SECRET` atau `DATABASE_URL` kosong saat startup. Koneksi database menggunakan `DATABASE_URL` (contoh: `postgresql://postgres:password@localhost:5432/data_penjualan_batik_deden`).

### 4. Siapkan database

Buat database PostgreSQL terlebih dahulu:

```sql
CREATE DATABASE data_penjualan_batik_deden;
```

Lalu jalankan migrasi untuk membuat semua tabel:

```bash
npm run migrate up
```

### 5. Buat akun admin

Jalankan perintah interaktif berikut untuk membuat akun admin pertama (atau me-reset password admin):

```bash
npm run reset-password
```

Skrip akan meminta konfirmasi, membuat password sementara acak 12 karakter, menyimpan hash-nya dengan `must_change_password = true`, dan menampilkan password sementara **sekali** di terminal. Anda juga dapat menentukan argumen langsung via `--username` dan `--password`. Setelah login, admin wajib mengganti password lewat `PUT /api/v1/auth/password`.

---

## Menjalankan Server

### Mode development (dengan auto-reload)

```bash
npm run dev
```

### Mode production

```bash
npm start
```

Server berjalan di `http://localhost:3000` (atau sesuai `PORT` di `.env`).

| URL | Keterangan |
| :--- | :--- |
| `http://localhost:3000/api/v1/health` | Cek status server, database, dan AI service |
| `http://localhost:3000/api-docs` | Swagger UI — dokumentasi interaktif API |

---

## Layanan AI

Back-end memanggil dua layanan AI. Front-end tidak pernah memanggil keduanya langsung.

| Fitur | Env | Endpoint yang dipanggil | Layanan |
| :--- | :--- | :--- | :--- |
| Prediksi permintaan per motif | `AI_SERVICE_URL` (+ `AI_SERVICE_KEY` opsional) | `POST /api/v1/predict`, `GET /health` | ML service LSTM ensemble (FastAPI di Modal) |
| Ringkasan insight + rekomendasi | `AI_SUMMARY_URL` + `AI_SUMMARY_KEY` | `POST /summary` | Layanan Gemini (FastAPI di Vercel), dikirim header `X-API-Key` |

Jika `AI_SUMMARY_URL` kosong, ringkasan ikut ke `AI_SERVICE_URL`. Jika layanan ringkasan gagal, back-end tetap membuat ringkasan dari template lokal (`source: "template"`, `fallbackReason: "AI_SERVICE_UNAVAILABLE"`).

## Deploy (Vercel)

Back-end berjalan sebagai Vercel Function (`vercel.json`: framework Express, region `sin1` dekat database Neon). Refresh prediksi berjalan setelah respons terkirim lewat `waitUntil()` (`src/config/background.js`), jadi tidak terputus saat function selesai melayani request. Run yang tertahan `running` lebih dari 5 menit ditandai gagal agar refresh berikutnya bisa jalan.

```bash
npm i -g vercel
vercel link                     # pilih project back-end
vercel env add DATABASE_URL production   # ulangi untuk JWT_SECRET, CORS_ORIGIN, AI_SERVICE_URL, AI_SUMMARY_URL, AI_SUMMARY_KEY
DATABASE_URL=... npm run migrate up      # migrasi dijalankan dari lokal ke database tujuan
vercel deploy --prod
```

Deploy otomatis dari Git dimatikan (`git.deploymentEnabled: false`); deploy dilakukan lewat CLI.

## Pengujian API

Proyek belum menyertakan test suite otomatis (`npm test` akan menampilkan pesan error). Pengujian dilakukan secara manual lewat Swagger UI atau klien HTTP seperti Postman/curl.

### Langkah dasar

**1. Login untuk mendapatkan token:**

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "sandi-aman-minimal-8-karakter"}'
```

Respons berisi `accessToken` yang dipakai di langkah berikutnya.

**2. Cek status server (tanpa token):**

```bash
curl http://localhost:3000/api/v1/health
```

**3. Ambil daftar orders (dengan token):**

```bash
curl http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer <accessToken>"
```

### Menggunakan Swagger UI

Buka `http://localhost:3000/api-docs`, klik **Authorize**, masukkan `Bearer <accessToken>`, lalu coba endpoint langsung dari browser.

---

## Perintah Tambahan

| Perintah | Keterangan |
| :--- | :--- |
| `npm run dev` | Jalankan server dalam mode development (nodemon) |
| `npm start` | Jalankan server dalam mode production |
| `npm run migrate up` | Jalankan semua migrasi database |
| `npm run migrate down` | Rollback migrasi terakhir |
| `npm run reset-password` | Buat atau reset akun admin (interaktif) |
| `npm run seed-dummy` | Isi data dummy (wajib `ALLOW_DUMMY_SEED=true` di `.env`) |

### Seeder data dummy (opsional)

Tambahkan `ALLOW_DUMMY_SEED=true` di `.env`, lalu:

```bash
npm run seed-dummy
```

Seeder hanya menambahkan data `orders` dummy untuk keperluan pengembangan/pengujian lokal. Seeder bersifat idempoten — aman dijalankan berulang kali.

---

## Struktur Direktori

```
backend-batik-deden/
├── .env.example                  # Template variabel lingkungan
├── package.json
├── migrations/                   # Migrasi database (node-pg-migrate)
└── src/
    ├── server.js                 # Entry point
    ├── app.js                    # Inisialisasi Express, CORS, Swagger UI
    ├── config/
    │   ├── db.js                 # PostgreSQL connection pool
    │   ├── aiClient.js           # HTTP client ke layanan AI
    │   └── swagger.js            # Spesifikasi OpenAPI 3.1 untuk Swagger UI
    ├── routes/router.js          # Definisi semua endpoint /api/v1
    ├── controllers/              # Handler request per fitur
    ├── services/                 # Logika bisnis per fitur
    ├── repositories/             # Query SQL ke database
    ├── middlewares/              # Auth, validasi, rate limit, upload
    ├── validators/               # Skema validasi Joi
    ├── exceptions/               # Kelas error (ClientError, NotFoundError, dll.)
    ├── scripts/resetPassword.js  # CLI reset/buat akun admin
    └── seeders/seedDummy.js      # Seeder data dummy
```

---

## Referensi API

Base URL: `http://localhost:3000/api/v1`

Semua endpoint kecuali `GET /health` dan `POST /auth/login` memerlukan header:

```
Authorization: Bearer <accessToken>
```

> **Catatan:** Selama `user.mustChangePassword` bernilai `true`, seluruh endpoint selain `POST /auth/login`, `GET /auth/me`, `PUT /auth/password`, dan `GET /health` akan menolak permintaan dengan `403 PASSWORD_CHANGE_REQUIRED`.

### Autentikasi

| Method | Endpoint | Auth | Keterangan |
| :---: | :--- | :---: | :--- |
| `POST` | `/auth/login` | ✗ | Login dengan `username` & `password` |
| `POST` | `/auth/logout` | ✓ | Cabut token aktif |
| `GET` | `/auth/me` | ✓ | Profil admin yang sedang login |
| `PUT` | `/auth/password` | ✓ | Ganti kata sandi (mengeluarkan token baru) |

### Orders

| Method | Endpoint | Auth | Keterangan |
| :---: | :--- | :---: | :--- |
| `GET` | `/orders` | ✓ | Daftar orders (filter, sort, paginasi) |
| `POST` | `/orders` | ✓ | Tambah satu order |
| `GET` | `/orders/options` | ✓ | Nilai unik motif, kota, dan rentang tanggal |
| `GET` | `/orders/:id` | ✓ | Detail satu order |
| `PUT` | `/orders/:id` | ✓ | Perbarui order |
| `DELETE` | `/orders/:id` | ✓ | Hapus order |
| `GET` | `/orders/import/template` | ✓ | Unduh template CSV impor |
| `POST` | `/orders/import` | ✓ | Impor file `.csv` / `.xlsx` (maks 2 MB, 5000 baris) |

### Dashboard, Forecast & Summary

| Method | Endpoint | Auth | Keterangan |
| :---: | :--- | :---: | :--- |
| `GET` | `/dashboard` | ✓ | Metrik ringkasan periode tertentu |
| `GET` | `/forecast` | ✓ | Prediksi permintaan tersimpan |
| `POST` | `/forecast/refresh` | ✓ | Picu refresh prediksi di background |
| `POST` | `/summary` | ✓ | Buat ringkasan insight |
| `GET` | `/summary/history` | ✓ | Riwayat ringkasan tersimpan |
| `GET` | `/summary/:id` | ✓ | Detail satu ringkasan |
| `GET` | `/health` | ✗ | Status server, database, dan AI service |

Dokumentasi interaktif lengkap tersedia di Swagger UI (`/api-docs`), dengan spesifikasi OpenAPI pada `src/config/swagger.js`.
