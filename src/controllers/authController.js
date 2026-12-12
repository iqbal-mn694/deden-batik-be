import { loginAdmin, requestLupaSandi, aturUlangSandi } from '../services/authService.js';

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER: Login admin
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/login
 * Kredensial sudah divalidasi oleh middleware validasiLogin (tersedia di req.dataLogin).
 * Token dikembalikan sebagai cookie HttpOnly sekaligus di body respons.
 */
export const handleLogin = async (req, res, next) => {
    const { username, password } = req.dataLogin;

    try {
        const { token, expiresAt } = await loginAdmin(username, password);

        // Kirim token sebagai cookie HttpOnly agar tidak bisa diakses JS di browser
        /*
        res.cookie('token', token, {
            httpOnly: true,
            secure: true, // <- nanti pakai yang ini secure: process.env.NODE_ENV === 'production'
            sameSite: 'none', // nanti pakai yang ini sameSite: 'strict', 
            maxAge: 8 * 60 * 60 * 1000, // 8 jam dalam milidetik
        });
        */

        return res.status(200).json({
            status: 'berhasil',
            pesan: 'Login berhasil.',
            token, // disertakan di body untuk client berbasis API (JWT)
            expiresAt,
        });
    } catch (err) {
        return next(err);
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER: Logout admin
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/logout
 * Menghapus cookie token dari browser.
 */
export const handleLogout = (req, res) => {
    /*
    res.clearCookie('token', {
        httpOnly: true,
        secure: true, //secure: process.env.NODE_ENV === 'production' //, <- nanti pakai yang ini
        sameSite: 'none' //sameSite: 'strict', // <- ,  nanti pakai yang ini
    });
    */
    return res.status(200).json({ status: 'berhasil', pesan: 'Logout berhasil.' });
};

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER: Lupa kata sandi
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/lupa-sandi
 * Email sudah divalidasi oleh middleware validasiLupaSandi (tersedia di req.dataLupaSandi).
 * Selalu membalas 200 dengan pesan identik baik email terdaftar maupun tidak.
 */
export const handleLupaSandi = async (req, res, next) => {
    const { email } = req.dataLupaSandi;

    try {
        await requestLupaSandi(email);
        return res.status(200).json({
            status: 'berhasil',
            pesan: 'Jika email terdaftar, tautan atur ulang kata sandi telah dikirim ke email Anda.',
        });
    } catch (err) {
        return next(err);
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// HANDLER: Atur ulang kata sandi
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/atur-ulang-sandi
 * Payload sudah divalidasi oleh middleware validasiAturUlangSandi (tersedia di req.dataAturUlangSandi).
 */
export const handleAturUlangSandi = async (req, res, next) => {
    const { token, password } = req.dataAturUlangSandi;

    try {
        await aturUlangSandi(token, password);
        return res.status(200).json({
            status: 'berhasil',
            pesan: 'Kata sandi berhasil diperbarui. Silakan login kembali.',
        });
    } catch (err) {
        return next(err);
    }
};
