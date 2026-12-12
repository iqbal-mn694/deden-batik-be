import { Router } from 'express';
import multer from 'multer';
import {
    handleAmbilPesanan,
    handleTambahPesanan,
    handleUbahPesanan,
    handleHapusPesanan,
    handleImporPesanan,
} from '../controllers/pesananController.js';
import { handleLogin, handleLogout, handleLupaSandi, handleAturUlangSandi } from '../controllers/authController.js';
import { handleAmbilMotif, handleTambahMotif } from '../controllers/motifController.js';
import { validasiTipeFile } from '../middlewares/validasiTipeFile.js';
import { validasiPesanan } from '../middlewares/validasiPesanan.js';
import { validasiMotif } from '../middlewares/validasiMotif.js';
import { validasiQueryPesanan } from '../middlewares/validasiQueryPesanan.js';
import { validasiId } from '../middlewares/validasiId.js';
import { validasiLogin } from '../middlewares/validasiLogin.js';
import { validasiLupaSandi } from '../middlewares/validasiLupaSandi.js';
import { validasiAturUlangSandi } from '../middlewares/validasiAturUlangSandi.js';
import { batasLoginGagal } from '../middlewares/batasLoginGagal.js';
import { batasiPermintaanLupaSandi } from '../middlewares/batasiPermintaanLupaSandi.js';
import { verifikasiToken } from '../middlewares/verifikasiToken.js';

const router = Router();

// Konfigurasi multer: simpan file di memori (buffer), batas maksimal 5 MB
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
});

// ─── Rute Autentikasi ─────────────────────────────────────────────────────────

// POST /api/v1/auth/login  → login admin
router.post('/auth/login', validasiLogin, batasLoginGagal, handleLogin);

// POST /api/v1/auth/logout  → logout admin
router.post('/auth/logout', handleLogout);

// POST /api/v1/auth/lupa-sandi  → minta tautan atur ulang kata sandi via email
router.post('/auth/lupa-sandi', batasiPermintaanLupaSandi, validasiLupaSandi, handleLupaSandi);

// POST /api/v1/auth/atur-ulang-sandi  → simpan kata sandi baru menggunakan token reset
router.post('/auth/atur-ulang-sandi', validasiAturUlangSandi, handleAturUlangSandi);

// ─── Rute Motif Batik ─────────────────────────────────────────────────────────

// GET /api/v1/motif  → ambil daftar motif terdaftar urut abjad
router.get('/motif', verifikasiToken, handleAmbilMotif);

// POST /api/v1/motif  → tambah motif baru
router.post('/motif', verifikasiToken, validasiMotif, handleTambahMotif);

// ─── Rute Input & Daftar Pesanan ──────────────────────────────────────────────

// GET /api/v1/pesanan  → ambil daftar pesanan dengan filter & paginasi opsional
router.get('/pesanan', verifikasiToken, validasiQueryPesanan, handleAmbilPesanan);

// POST /api/v1/pesanan  → tambah satu pesanan
router.post('/pesanan', verifikasiToken, validasiPesanan, handleTambahPesanan);

// PUT /api/v1/pesanan/:id  → ubah satu pesanan berdasarkan ID
router.put('/pesanan/:id', verifikasiToken, validasiId, validasiPesanan, handleUbahPesanan);

// DELETE /api/v1/pesanan/:id  → hapus satu pesanan berdasarkan ID
router.delete('/pesanan/:id', verifikasiToken, validasiId, handleHapusPesanan);

// ─── Rute Input Massal ────────────────────────────────────────────────────────

// POST /api/v1/pesanan/impor  → impor banyak pesanan dari file Excel/CSV
// Urutan middleware: verifikasi token → upload file → validasi tipe → proses impor
router.post('/pesanan/impor', verifikasiToken, upload.single('file'), validasiTipeFile, handleImporPesanan);

export default router;

