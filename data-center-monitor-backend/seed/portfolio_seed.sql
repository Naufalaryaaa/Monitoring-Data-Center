-- Portfolio Demo Seed Data for PT Pindad Database Monitoring
-- Usage (bash):       mysql -u root < data-center-monitor-backend/seed/portfolio_seed.sql
-- Usage (PowerShell): Get-Content data-center-monitor-backend\seed\portfolio_seed.sql | mysql -u root
-- Demo login account (auto-seeded by Go backend on startup): demo / demo123

CREATE DATABASE IF NOT EXISTS monitoring_db;
USE monitoring_db;

CREATE TABLE IF NOT EXISTS db_sizes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    date DATE NOT NULL,
    filename VARCHAR(255) NOT NULL,
    application VARCHAR(50) NOT NULL,
    size_kb BIGINT NOT NULL,
    status VARCHAR(50) DEFAULT NULL,
    environment VARCHAR(32) DEFAULT NULL,
    notes VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL
);

TRUNCATE TABLE db_sizes;

INSERT INTO db_sizes (date, filename, application, size_kb, status, environment, notes) VALUES
-- 2025-04-05 (Baseline awal)
('2025-04-05', 'erp_pindad.sql',       'erp.pindad.co.id',      4210, 'Aktif',    'Production', 'Backup rutin mingguan ERP produksi'),
('2025-04-05', 'hris_pindad.sql',      'hris.pindad.co.id',     1980, 'Aktif',    'Production', 'Snapshot data kepegawaian & absensi'),
('2025-04-05', 'scm_logistik.sql',     'scm.pindad.co.id',      2640, 'Aktif',    'Production', 'Database rantai pasok & gudang material'),
('2025-04-05', 'simak_asset.sql',      'simak.pindad.co.id',    1180, 'Aktif',    'Staging',    'Uji coba modul manajemen aset pabrik'),
('2025-04-05', 'eproc_vendor.sql',     'eproc.pindad.co.id',     920, 'Aktif',    'Staging',    'Portal pengadaan & data vendor staging'),
('2025-04-05', 'arsip_legacy_2023.sql','legacy.pindad.co.id',   2850, 'Inactive', 'Obsolete',   'Arsip read-only sistem ERP generasi lama'),

-- 2025-04-19 (Pertumbuhan normal)
('2025-04-19', 'erp_pindad.sql',       'erp.pindad.co.id',      4590, 'Aktif',    'Production', 'Pertumbuhan transaksi produksi kuartal 2'),
('2025-04-19', 'hris_pindad.sql',      'hris.pindad.co.id',     2140, 'Aktif',    'Production', 'Penambahan rekap lembur & payroll April'),
('2025-04-19', 'scm_logistik.sql',     'scm.pindad.co.id',      2890, 'Aktif',    'Production', 'Pencatatan batch pengiriman komponen'),
('2025-04-19', 'simak_asset.sql',      'simak.pindad.co.id',    1310, 'Aktif',    'Staging',    'Sinkronisasi data inventaris divisi senjata'),
('2025-04-19', 'portal_pindad.sql',    'pindad.co.id',           780, 'Aktif',    'Production', 'CMS portal korporat dan katalog produk'),
('2025-04-19', 'eproc_vendor.sql',     'eproc.pindad.co.id',    1040, 'Aktif',    'Staging',    'Pengujian dokumen lelang vendor baru'),

-- 2025-05-03 (Ekspansi data)
('2025-05-03', 'erp_pindad.sql',       'erp.pindad.co.id',      4980, 'Aktif',    'Production', 'Backup sebelum tutup buku bulanan'),
('2025-05-03', 'hris_pindad.sql',      'hris.pindad.co.id',     2290, 'Aktif',    'Production', 'Update data pelatihan & sertifikasi SDM'),
('2025-05-03', 'scm_logistik.sql',     'scm.pindad.co.id',      3120, 'Aktif',    'Production', 'Penambahan log distribusi alat berat'),
('2025-05-03', 'simak_asset.sql',      'simak.pindad.co.id',    1450, 'Aktif',    'Staging',    'Testing fitur depresiasi otomatis'),
('2025-05-03', 'portal_pindad.sql',    'pindad.co.id',           845, 'Aktif',    'Production', 'Publikasi rilis pers & galeri pameran'),
('2025-05-03', 'eproc_vendor.sql',     'eproc.pindad.co.id',    1160, 'Aktif',    'Staging',    'Load test katalog penyedia barang'),
('2025-05-03', 'arsip_legacy_2023.sql','legacy.pindad.co.id',   2850, 'Inactive', 'Obsolete',   'Verifikasi integritas arsip bulanan'),

-- 2025-05-17 (Puncak kapasitas sebelum anomali)
('2025-05-17', 'erp_pindad.sql',       'erp.pindad.co.id',      5480, 'Aktif',    'Production', 'Backup penuh pra-upgrade modul akuntansi'),
('2025-05-17', 'hris_pindad.sql',      'hris.pindad.co.id',     2390, 'Aktif',    'Production', 'Backup rutin mingguan SDM'),
('2025-05-17', 'scm_logistik.sql',     'scm.pindad.co.id',      3380, 'Aktif',    'Production', 'Backup rutin mingguan logistik'),
('2025-05-17', 'simak_asset.sql',      'simak.pindad.co.id',    1520, 'Aktif',    'Staging',    'Pre-release QA staging aset'),
('2025-05-17', 'portal_pindad.sql',    'pindad.co.id',           910, 'Aktif',    'Production', 'Update halaman produk kendaraan khusus'),
('2025-05-17', 'eproc_vendor.sql',     'eproc.pindad.co.id',    1250, 'Aktif',    'Staging',    'Backup staging sebelum pembersihan log'),

-- 2025-05-31 (Terbaru - mencakup 2 anomali penurunan ukuran realistis untuk demo alert)
('2025-05-31', 'erp_pindad.sql',       'erp.pindad.co.id',      4620, 'Aktif',    'Production', 'Penurunan anomali (-15.7%) - cek tabel audit & dump job'),
('2025-05-31', 'hris_pindad.sql',      'hris.pindad.co.id',     2480, 'Aktif',    'Production', 'Backup akhir bulan Mei normal'),
('2025-05-31', 'scm_logistik.sql',     'scm.pindad.co.id',      3640, 'Aktif',    'Production', 'Backup akhir bulan Mei - pertumbuhan normal'),
('2025-05-31', 'simak_asset.sql',      'simak.pindad.co.id',    1090, 'Aktif',    'Staging',    'Penurunan ukuran (-28.3%) pasca purge data uji staging'),
('2025-05-31', 'portal_pindad.sql',    'pindad.co.id',           960, 'Aktif',    'Production', 'Backup rutin akhir bulan portal korporat'),
('2025-05-31', 'eproc_vendor.sql',     'eproc.pindad.co.id',    1310, 'Aktif',    'Staging',    'Stabil pasca optimasi indeks tabel vendor'),
('2025-05-31', 'arsip_legacy_2023.sql','legacy.pindad.co.id',   2850, 'Inactive', 'Obsolete',   'Arsip statis - kandidat retensi cold storage');
