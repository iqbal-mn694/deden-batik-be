import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { AuthenticationError } from '../exceptions/AuthenticationError.js';
import { KontrakError } from '../middlewares/errorHandler.js';

/**
 * Membuat accessToken JWT, expiresAt, dan objek user untuk respons autentikasi.
 */
const buatResponAuth = (user) => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET belum di-set di .env');
    }

    const payload = { id: user.id, username: user.username };
    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    const decoded = jwt.decode(accessToken);
    const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000).toISOString()
        : null;

    return {
        accessToken,
        expiresAt,
        user: {
            username: user.username,
            displayName: user.display_name || user.username,
            mustChangePassword: Boolean(user.must_change_password),
        },
    };
};

/**
 * Mencari user berdasarkan username, memverifikasi password, lalu membuat JWT.
 */
export const loginAdmin = async (username, password) => {
    const result = await pool.query(
        'SELECT id, username, display_name, password_hash, must_change_password FROM admins WHERE username = $1',
        [username]
    );

    const user = result.rows[0];

    const passwordCocok = user
        ? await bcrypt.compare(password, user.password_hash)
        : false;

    if (!passwordCocok || !user) {
        throw new AuthenticationError('Username atau password salah.', 'INVALID_CREDENTIALS');
    }

    return buatResponAuth(user);
};

/**
 * Mengambil profil admin aktif berdasarkan ID dari token JWT.
 */
export const ambilProfilAdmin = async (userId) => {
    const result = await pool.query(
        'SELECT username, display_name, must_change_password FROM admins WHERE id = $1',
        [userId]
    );
    const user = result.rows[0];
    if (!user) {
        throw new AuthenticationError('Silakan login terlebih dahulu.', 'UNAUTHORIZED');
    }
    return {
        username: user.username,
        displayName: user.display_name || user.username,
        mustChangePassword: Boolean(user.must_change_password),
    };
};

/**
 * Mengubah kata sandi admin yang sedang login (PUT /auth/password).
 * Memverifikasi kata sandi lama, memperbarui hash, menonaktifkan must_change_password,
 * memperbarui password_changed_at sehingga token lama otomatis ditolak, lalu menerbitkan token baru.
 */
export const ubahSandiAdmin = async (adminId, currentPassword, newPassword) => {
    const result = await pool.query(
        'SELECT id, password_hash FROM admins WHERE id = $1',
        [adminId]
    );
    const admin = result.rows[0];
    if (!admin) {
        throw new AuthenticationError('Silakan login terlebih dahulu.', 'UNAUTHORIZED');
    }

    const cocok = await bcrypt.compare(currentPassword, admin.password_hash);
    if (!cocok) {
        throw new KontrakError(
            400,
            'VALIDATION_ERROR',
            'Password belum bisa diganti. Periksa kolom yang ditandai.',
            [{ field: 'currentPassword', message: 'Password lama salah.' }]
        );
    }

    if (newPassword === currentPassword) {
        throw new KontrakError(
            400,
            'VALIDATION_ERROR',
            'Password belum bisa diganti. Periksa kolom yang ditandai.',
            [{ field: 'newPassword', message: 'Password baru harus berbeda dari password lama.' }]
        );
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updateResult = await pool.query(
        `UPDATE admins
         SET password_hash = $1,
             must_change_password = false,
             password_changed_at = NOW()
         WHERE id = $2
         RETURNING id, username, display_name, must_change_password`,
        [passwordHash, adminId]
    );

    return buatResponAuth(updateResult.rows[0]);
};

// Penyimpanan sementara token JWT yang sudah di-logout (token -> timestamp kedaluwarsa ms)
const revokedTokens = new Map();

const bersihkanTokenKedaluwarsa = () => {
    const sekarang = Date.now();
    for (const [token, expiresAtMs] of revokedTokens.entries()) {
        if (expiresAtMs <= sekarang) {
            revokedTokens.delete(token);
        }
    }
};

/**
 * Mencabut token JWT admin agar tidak dapat digunakan lagi setelah logout.
 */
export const logoutAdmin = (token, expSeconds) => {
    if (!token) return;
    bersihkanTokenKedaluwarsa();
    const expiresAtMs = expSeconds
        ? expSeconds * 1000
        : Date.now() + 8 * 60 * 60 * 1000;
    revokedTokens.set(token, expiresAtMs);
};

/**
 * Memeriksa apakah token JWT sudah dicabut melalui logout.
 */
export const isTokenRevoked = (token) => {
    if (!token || !revokedTokens.has(token)) {
        return false;
    }
    const expiresAtMs = revokedTokens.get(token);
    if (expiresAtMs <= Date.now()) {
        revokedTokens.delete(token);
        return false;
    }
    return true;
};
