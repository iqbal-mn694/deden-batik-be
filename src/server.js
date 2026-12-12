import express from 'express';
// import cookieParser from 'cookie-parser';
import 'dotenv/config';
import swaggerUi from 'swagger-ui-express';
import router from './routes/router.js';
import { cekKoneksiDatabase } from './config/db.js';
import swaggerDocument from './swagger.js';
import cors from 'cors';
const ENV_WAJIB = [
    'JWT_SECRET',
    'PGUSER',
    'PGPASSWORD',
    'PGHOST',
    'PGDATABASE',
    'PGPORT',
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_USER',
    'SMTP_PASS',
    'EMAIL_FROM',
    'FRONTEND_URL',
    'RESET_TOKEN_EXPIRES_MINUTES',
];
const envKosong = ENV_WAJIB.filter((kunci) => !process.env[kunci] || process.env[kunci].trim() === '');
if (envKosong.length > 0) {
    console.error(`Konfigurasi .env tidak lengkap. Variabel wajib belum diisi: ${envKosong.join(', ')}`);
    process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
const host = process.env.HOST || 'localhost';
const port = process.env.PORT || '3000';

app.use(express.json());
// app.use(cookieParser());

// Dokumentasi interaktif API (Swagger UI) di /api-docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// cors 

app.use(cors({
  origin: process.env.FRONTEND_URL,  // sudah ada di .env
  // credentials: true,                  // wajib karena pakai cookie
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
}));



// Pasang semua rute di bawah prefix /api/v1
app.use('/api/v1', router);



// ─── Handler Route Tidak Dikenal (404) ────────────────────────────────────────
app.use((req, res) => {
    return res.status(404).json({
        status: 'gagal',
        pesan: 'Rute tidak ditemukan.',
    });
});

// ─── Error Handler Global ─────────────────────────────────────────────────────
// Menangkap error yang diteruskan via next(err) dari handler manapun.
// Memastikan format respons error konsisten di seluruh aplikasi.
const PG_KONEKSI_CODES = new Set([
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
    '57P01',
    '57P02',
    '57P03',
    '08000',
    '08001',
    '08003',
    '08004',
    '08006',
]);

const PG_INPUT_CODES = new Set(['22003', '22P02', '22007', '22008', '23514']);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    const pgCode = err.code ?? err.errors?.[0]?.code;
    const msg = err.message ?? '';

    const isPgConnectionError =
        PG_KONEKSI_CODES.has(pgCode) ||
        /timeout exceeded when trying to connect|Connection terminated unexpectedly|Query read timeout/i.test(msg);

    if (isPgConnectionError) {
        console.error('Database error:', msg || pgCode);
        return res.status(503).json({
            status: 'gagal',
            pesan: 'Layanan database sedang tidak tersedia. Silakan coba lagi nanti.',
        });
    }

    if (PG_INPUT_CODES.has(pgCode)) {
        console.error('Database input error:', pgCode, msg);
        return res.status(400).json({
            status: 'gagal',
            pesan: 'Data yang dikirim tidak valid atau di luar batas yang diizinkan.',
        });
    }

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            status: 'gagal',
            pesan: 'Format JSON pada body request tidak valid.',
        });
    }

    if (err.name === 'MulterError') {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                status: 'gagal',
                pesan: 'Ukuran file terlalu besar. Maksimal 5 MB.',
            });
        }
        return res.status(400).json({
            status: 'gagal',
            pesan: 'File unggahan tidak valid. Pastikan menggunakan field "file".',
        });
    }

    console.error('Unhandled error:', msg);
    const statusCode = err.statusCode ?? err.status ?? 500;
    const pesan = statusCode >= 500
        ? 'Terjadi kesalahan pada server.'
        : msg;
    const respons = { status: 'gagal', pesan };
    if (statusCode < 500 && err.errors) {
        respons.message = pesan;
        respons.errors = err.errors;
    }
    if (statusCode === 429 && err.retryAfter !== undefined) {
        res.setHeader('Retry-After', String(err.retryAfter));
        respons.retryAfter = err.retryAfter;
    }
    return res.status(statusCode).json(respons);
});

const mulai = async () => {
    try {
        await cekKoneksiDatabase();
    } catch (err) {
        console.error('Database gagal terhubung, server tidak dijalankan:', err.message);
        process.exit(1);
    }

    app.listen(port, () => {
        console.log(`Server running on http://${host}:${port}`);
    });
};

mulai();

