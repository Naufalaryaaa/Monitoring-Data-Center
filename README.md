# PT Pindad — Data Center Database Monitoring

Aplikasi full-stack untuk memantau pertumbuhan ukuran file backup database (`.sql`), mengelola inventaris environment (`Production`, `Staging`, `Obsolete`), dan mendeteksi secara otomatis penurunan ukuran snapshot database yang berpotensi menandakan anomali atau kegagalan backup.

Project ini berawal dari project magang di **PT Pindad** dan dikembangkan lebih lanjut menjadi versi portofolio *production-grade* menggunakan **Go (`net/http`)**, **MySQL**, dan **React + Tailwind CSS + Recharts**.

---

## Cuplikan Tampilan & Penjelasan Fitur

### 1. Halaman Login & Autentikasi (`/` & `/register`)
![Halaman Login PT Pindad](docs/screenshots/01-login.png)

- **Split-screen enterprise layout** dengan identitas visual PT Pindad (*Deep Navy* `#0F1D56` + aksen *Brass Gold* `#B8922A`) dan logo resmi PT Pindad di dalam badge putih berkontras tinggi.
- Mendukung **bcrypt password hashing** (termasuk migrasi transparan untuk akun plaintext lama di database) serta autentikasi stateless berbasis **HS256 JWT** (`Authorization: Bearer <token>`).
- Tersedia tombol **"Isi Akun Demo (`demo / demo123`)"** agar reviewer/recruiter bisa langsung mencoba seluruh fitur aplikasi dalam sekali klik.

---

### 2. Dashboard Analitik 4 Grafik (`/dashboard`)
![Dashboard Analitik 4 Grafik](docs/screenshots/02-dashboard.png)

- **4 KPI Summary Cards**: menampilkan *Total Database*, *Total Storage (Terbaru)*, *Production Aktif*, dan *Peringatan Penurunan* secara real-time dari MySQL.
- **4 Grafik Analitik Interaktif (Grid 2×2)**:
  1. **Tren Ukuran Database (`AreaChart`)**: memantau akumulasi atau histori per database tertentu dengan filter komposabel (pilih database, filter environment, dan rentang tanggal).
  2. **Pertumbuhan Kapasitas per Environment (`LineChart` multi-series)**: membandingkan tren kapasitas `Production`, `Staging`, dan `Obsolete` berdampingan dari waktu ke waktu.
  3. **Perbandingan Ukuran per Database (`BarChart` horizontal)**: peringkat kapasitas snapshot terbaru tiap database dengan pewarnaan sesuai environment.
  4. **Distribusi Kapasitas Environment (`PieChart` Donut)**: proporsi total penyimpanan terbaru lengkap dengan persentase dan jumlah database per environment.
- **Panel Operasional Bawah**: pratinjau **5 Upload Terbaru** lengkap dengan indikator persentase perubahan (`+`/`-`) serta panel **Anomali Penurunan Size** yang langsung menyoroti penurunan kapasitas antar-snapshot berurutan.

---

### 3. Informasi & Manajemen Database (`/databases`)
![Halaman Informasi Database](docs/screenshots/03-database-list.png)

- **Tabel Inventaris Lengkap**: menampilkan nama file `.sql`, aplikasi/domain terkait, badge *Environment* & *Status*, ukuran snapshot beserta delta persentase terhadap snapshot sebelumnya, tanggal, dan catatan operasional.
- **Kontrol Eksplorasi Data**: pencarian real-time (`filename`, `application`, `notes`), filter *Environment* & *Status*, pengurutan (*Tanggal Terbaru*, *Ukuran Terbesar/Terkecil*, *Nama A–Z*), serta toggle **Terbaru** (1 snapshot terbaru per database) vs **Riwayat** (seluruh histori upload).
- **CRUD & Export**: mendukung **Edit metadata** (`PUT /db-sizes/{id}`), **Hapus snapshot** (`DELETE /db-sizes/{id}`) dengan dialog konfirmasi, dan **Export CSV** (RFC-4180) sesuai filter yang aktif.

---

### 4. Upload Snapshot Database `.sql` (`/upload`)
![Halaman Upload Database](docs/screenshots/04-upload.png)

- **Drag-and-Drop `.sql`**: mendukung seret-lepas maupun pilih file manual dengan validasi ekstensi `.sql`, pratinjau nama & ukuran file, serta pembatasan ukuran upload (`100 MB`) dan sanitasi filename (`filepath.Base`) di sisi backend.
- **Deteksi Penurunan Otomatis**: saat snapshot baru diunggah, backend menyimpannya secara *atomic* ke `sql_files/`, mencatatnya ke MySQL, lalu membandingkan dengan snapshot sebelumnya untuk file yang sama. Jika ukuran turun, sistem langsung menampilkan peringatan di UI, mencatatnya di lonceng notifikasi, dan mengirim alert email (jika SMTP dikonfigurasi).

---

## Arsitektur & Tech Stack

| Layer | Teknologi |
|---|---|
| **Frontend** | React 19, React Router v7, Tailwind CSS, Recharts, React Icons |
| **Backend** | Go 1.24 (`net/http`, `rs/cors`, `joho/godotenv`, `robfig/cron/v3`, `golang.org/x/crypto/bcrypt`, HS256 JWT) |
| **Database** | MySQL (`monitoring_db` — tabel `db_sizes` dan `users`) |

### Struktur Direktori

```text
Monitoring-Data-Center/
├── docs/screenshots/                 # Cuplikan layar aplikasi untuk dokumentasi
├── data-center-monitor/              # Frontend React
│   ├── public/
│   └── src/
│       ├── assets/pindad.png         # Logo resmi PT Pindad
│       ├── components/               # AppLayout, Dashboard, DatabaseListPage, UploadPage, Login, Register, Notifications
│       ├── context/                  # AuthContext, ToastContext
│       ├── services/api.js           # HTTP client dengan auto-Bearer & 401 handler
│       └── utils/format.js           # Format ukuran/tanggal, delta snapshot, filter & CSV export
└── data-center-monitor-backend/      # Backend Go (modular, kompatibel `go run main.go`)
    ├── main.go
    ├── .env.example                  # Template konfigurasi environment (tanpa kredensial)
    ├── seed/portfolio_seed.sql       # Dataset demo 32 snapshot (7 DB) + 2 anomali penurunan
    ├── demo_uploads/                 # 4 file .sql siap unggah untuk demo upload naik/turun
    └── internal/
        ├── config/                   # Konfigurasi environment
        ├── models/                   # Struct DTO & logika deteksi penurunan ukuran
        ├── auth/                     # Bcrypt, migrasi legacy, HS256 JWT & middleware
        └── handlers/                 # HTTP handler CRUD, upload, alerts & email notifier
```

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Go** 1.24+
- **Node.js** 18+ & **npm**
- **MySQL** (misalnya via XAMPP / MySQL Server lokal di `localhost:3306`)

### 1. Siapkan Database MySQL
Buat database `monitoring_db` dan muat dataset demo PT Pindad (32 snapshot lintas 7 database + 2 contoh anomali penurunan ukuran):

```bash
# macOS / Linux / Git Bash
mysql -u root < data-center-monitor-backend/seed/portfolio_seed.sql
```

```powershell
# Windows PowerShell
Get-Content data-center-monitor-backend\seed\portfolio_seed.sql -Raw | mysql -u root
```

*(Tersedia juga 4 file `.sql` siap unggah di `data-center-monitor-backend/demo_uploads/` untuk mendemokan upload normal maupun trigger alert penurunan ukuran secara langsung.)*

### 2. Jalankan Backend (Go — Port `8080`)

```bash
cd data-center-monitor-backend
cp .env.example .env
# Sesuaikan DB_DSN dan JWT_SECRET di .env bila diperlukan
go run main.go
```

Backend akan aktif di `http://localhost:8080`.

### 3. Jalankan Frontend (React — Port `3000`)

```bash
cd data-center-monitor
npm install
npm start
```

Buka `http://localhost:3000` di browser.

### Akun Demo
Saat backend dijalankan pertama kali, akun demo otomatis disiapkan:
- **Username:** `demo`
- **Password:** `demo123`

---

## Ringkasan API Endpoint

| Method | Endpoint | Auth | Deskripsi |
|---|---|---|---|
| `GET` | `/health` | Publik | Health check status server |
| `POST` | `/register` | Publik | Registrasi user baru (`bcrypt`) + return JWT |
| `POST` | `/login` | Publik | Login + return JWT |
| `GET` | `/me` | Bearer JWT | Informasi user yang sedang login |
| `GET` | `/db-sizes` | Bearer JWT | Daftar seluruh snapshot database (`[]` jika kosong) |
| `PUT` | `/db-sizes/{id}` | Bearer JWT | Perbarui metadata (`application`, `status`, `environment`, `notes`) |
| `DELETE` | `/db-sizes/{id}` | Bearer JWT | Hapus satu record snapshot |
| `POST` | `/upload` | Bearer JWT | Upload file `.sql` + deteksi penurunan ukuran otomatis |
| `GET` | `/alerts` | Bearer JWT | Daftar anomali penurunan ukuran antar-snapshot berurutan |

---

## Menjalankan Pengujian

```bash
# Unit test backend Go
cd data-center-monitor-backend
go test -v ./...

# Unit test & production build frontend React
cd data-center-monitor
npm test -- --watchAll=false
npm run build
```

> **Catatan Keamanan:** File `.env` sengaja tidak disertakan dalam repository (diabaikan melalui `.gitignore`). Gunakan `.env.example` sebagai template konfigurasi lokal dan jangan pernah meng-commit `JWT_SECRET` produksi atau kredensial SMTP ke repository publik.
