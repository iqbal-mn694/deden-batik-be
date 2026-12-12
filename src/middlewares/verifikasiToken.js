import jwt from 'jsonwebtoken';

// ─────────────────────────────────────────────────────────────────────────────
// MIDDLEWARE: Verifikasi JWT (guard rute terproteksi)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Middleware yang memeriksa keberadaan dan kevalidan JWT.
 * Token dibaca dari cookie 'token' atau header Authorization (Bearer scheme).
 * Jika valid, payload token disimpan ke req.penggunaLogin dan dilanjutkan ke next().
 * Jika tidak valid atau tidak ada, mengembalikan respons 401.
 */
export const verifikasiToken = (req, res, next) => {
    let token;
    /*
    // Coba ambil token dari cookie terlebih dahulu, lalu dari header Authorization
    token = req.cookies?.token;
    */

    if (!token) {
        const authHeader = req.headers['authorization'];
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.slice(7);
        }
    }

    if (!token) {
        return res.status(401).json({
            status: 'gagal',
            pesan: 'Akses ditolak. Token autentikasi tidak ditemukan.',
        });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        req.penggunaLogin = payload;
        next();
    } catch (err) {
        const pesan = err.name === 'TokenExpiredError'
            ? 'Sesi telah berakhir. Silakan login kembali.'
            : 'Token tidak valid. Silakan login kembali.';

        return res.status(401).json({ status: 'gagal', pesan });
    }
};

