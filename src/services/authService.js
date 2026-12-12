import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { AuthenticationError } from '../exceptions/AuthenticationError.js';
import { BadRequestError } from '../exceptions/BadRequestError.js';
import {
    cariUserBerdasarkanEmail,
    simpanTokenReset,
    hanguskanTokenAktifUser,
    cariTokenValidBerdasarkanHash,
    tandaiTokenTerpakai,
    ubahPasswordUser,
    hapusTokenKedaluwarsa,
} from '../penyimpanan_data_batik.js';
import { kirimEmailResetSandi } from './emailService.js';

// ─────────────────────────────────────────────────────────────────────────────
// SERVICE: Autentikasi admin
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mencari user berdasarkan username, memverifikasi password, lalu membuat JWT.
 * @param {string} username - Username dari request login.
 * @param {string} password - Password plaintext dari request login.
 * @returns {Promise<{ token: string, expiresAt: string }>} Token JWT dan waktu kedaluwarsanya (ISO 8601).
 * @throws {Error} Dengan statusCode 401 jika kredensial salah, atau 500 jika ada masalah server.
 */
export const loginAdmin = async (username, password) => {
    // Cari user di database berdasarkan username
    const result = await pool.query(
        'SELECT id, username, password_hash FROM users WHERE username = $1',
        [username]
    );

    const user = result.rows[0];

    // Jika user tidak ditemukan atau password tidak cocok, kembalikan pesan error yang sama
    // (tidak membedakan keduanya untuk mencegah user enumeration)
    const passwordCocok = user
        ? await bcrypt.compare(password, user.password_hash)
        : false;

    if (!passwordCocok || !user) {
        throw new AuthenticationError('Username atau password salah.');
    }

    // Buat dan tandatangani JWT
    
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET belum di-set di .env');
    }
    
    const payload = { id: user.id, username: user.username };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    const decoded = jwt.decode(token);
    const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000).toISOString()
        : null;

    return { token, expiresAt };
};

/**
 * Memproses permintaan lupa kata sandi.
 * Jika email terdaftar, membuat token acak, menyimpan hash SHA-256 ke database,
 * menghanguskan token lama milik user, dan mengirim email tautan atur ulang secara asinkron.
 * Tidak melempar error jika email tidak ditemukan atau pengiriman email gagal
 * agar keberadaan akun tidak bocor.
 * @param {string} email - Email yang sudah dinormalisasi oleh middleware validasi.
 * @returns {Promise<void>}
 */
export const requestLupaSandi = async (email) => {
    await hapusTokenKedaluwarsa();

    const user = await cariUserBerdasarkanEmail(email);
    if (!user) {
        return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresMinutes = Math.max(1, Number(process.env.RESET_TOKEN_EXPIRES_MINUTES) || 30);
    const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await hanguskanTokenAktifUser(user.id, client);
        await simpanTokenReset({ userId: user.id, tokenHash, expiresAt }, client);
        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }

    const baseUrl = (process.env.FRONTEND_URL || '').replace(/\/+$/, '');
    const resetLink = `${baseUrl}/atur-ulang-sandi?token=${token}`;

    // Pengiriman email tidak ditunggu agar waktu respons tidak membocorkan keberadaan akun
    kirimEmailResetSandi({
        to: user.email,
        username: user.username,
        resetLink,
        expiresMinutes,
    }).catch((err) => {
        console.error('Gagal mengirim email reset sandi:', err.message);
    });
};

/**
 * Mengatur ulang kata sandi menggunakan token reset yang valid.
 * Memperbarui password_hash, menandai token terpakai, dan menghanguskan token lain
 * milik user dalam satu transaksi database.
 * @param {string} token - Token mentah dari request.
 * @param {string} password - Kata sandi baru plaintext.
 * @returns {Promise<void>}
 */
export const aturUlangSandi = async (token, password) => {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const passwordHash = await bcrypt.hash(password, 10);

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const tokenRow = await cariTokenValidBerdasarkanHash(tokenHash, client);
        if (!tokenRow) {
            await client.query('ROLLBACK');
            throw new BadRequestError('Tautan atur ulang tidak valid atau sudah kedaluwarsa.');
        }

        await ubahPasswordUser(tokenRow.user_id, passwordHash, client);
        await tandaiTokenTerpakai(tokenRow.id, client);
        await hanguskanTokenAktifUser(tokenRow.user_id, client);
        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
};
