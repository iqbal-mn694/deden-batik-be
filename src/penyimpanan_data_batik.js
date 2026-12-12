import pool from './config/db.js';

const escapeLike = (nilai) => nilai.replace(/[\\%_]/g, '\\$&');
// Digantikan motif_id (tabel motif)
// const PESANAN_SELECT_COLS = `id, TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal, motif, jumlah, asal_pelanggan, TO_CHAR(created_at, 'YYYY-MM-DD') AS created_at`;
const PESANAN_SELECT_COLS = `p.id, TO_CHAR(p.tanggal, 'YYYY-MM-DD') AS tanggal, m.name AS motif, p.jumlah, p.asal_pelanggan, p.data_source AS "dataSource", TO_CHAR(p.created_at, 'YYYY-MM-DD') AS created_at`;

// ─────────────────────────────────────────────────────────────────────────────
// DATA LAYER: Motif
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mengambil seluruh daftar motif diurutkan berdasarkan abjad.
 * @returns {Promise<Array<{ id: number, name: string }>>}
 */
export const ambilDaftarMotif = async () => {
    const result = await pool.query({
        text: `SELECT id, name
               FROM motif
               ORDER BY LOWER(name) ASC, id ASC`,
    });
    return result.rows;
};

/**
 * Menambahkan motif baru ke tabel motif.
 * @param {string} name - Nama motif yang sudah dinormalisasi.
 * @returns {Promise<{ id: number, name: string }>}
 */
export const tambahMotif = async (name) => {
    const result = await pool.query({
        text: `INSERT INTO motif (name)
               VALUES ($1)
               RETURNING id, name`,
        values: [name],
    });
    return result.rows[0];
};

/**
 * Mencari satu motif berdasarkan nama (case-insensitive).
 * @param {string} name - Nama motif yang dicari.
 * @returns {Promise<{ id: number, name: string } | null>}
 */
export const cariMotifBerdasarkanNama = async (name) => {
    const result = await pool.query({
        text: `SELECT id, name
               FROM motif
               WHERE LOWER(name) = LOWER($1)
               LIMIT 1`,
        values: [name],
    });
    return result.rows[0] ?? null;
};

/**
 * Mengambil peta nama motif (lowercase) ke ID untuk kebutuhan impor massal.
 * @returns {Promise<Map<string, number>>}
 */
export const ambilPetaMotif = async () => {
    const result = await pool.query({
        text: 'SELECT id, name FROM motif',
    });
    const peta = new Map();
    for (const row of result.rows) {
        peta.set(row.name.toLowerCase(), row.id);
    }
    return peta;
};

// ─────────────────────────────────────────────────────────────────────────────
// DATA LAYER: Pesanan
// ─────────────────────────────────────────────────────────────────────────────

/* Digantikan motif_id (tabel motif)
export const ambilDaftarPesanan = async ({
    q,
    motif,
    asal_pelanggan,
    from,
    to,
    page,
    perPage,
} = {}) => {
    const kondisi = [];
    const values = [];

    if (q) {
        values.push(`%${escapeLike(q)}%`);
        const idx = values.length;
        kondisi.push(`(motif ILIKE $${idx} ESCAPE '\\' OR asal_pelanggan ILIKE $${idx} ESCAPE '\\')`);
    }

    if (motif) {
        values.push(`%${escapeLike(motif)}%`);
        kondisi.push(`motif ILIKE $${values.length} ESCAPE '\\'`);
    }

    if (asal_pelanggan) {
        values.push(`%${escapeLike(asal_pelanggan)}%`);
        kondisi.push(`asal_pelanggan ILIKE $${values.length} ESCAPE '\\'`);
    }

    if (from) {
        values.push(from);
        kondisi.push(`tanggal >= $${values.length}`);
    }

    if (to) {
        values.push(to);
        kondisi.push(`tanggal <= $${values.length}`);
    }

    const whereClause = kondisi.length > 0 ? `WHERE ${kondisi.join(' AND ')}` : '';

    if (page !== undefined && perPage !== undefined) {
        const countResult = await pool.query({
            text: `SELECT COUNT(*)::int AS total FROM pesanan ${whereClause}`,
            values,
        });
        const total = countResult.rows[0]?.total ?? 0;

        const offset = (page - 1) * perPage;
        const dataValues = [...values, perPage, offset];
        const dataResult = await pool.query({
            text: `SELECT ${PESANAN_SELECT_COLS}
                   FROM pesanan
                   ${whereClause}
                   ORDER BY tanggal DESC, id DESC
                   LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
            values: dataValues,
        });

        return {
            items: dataResult.rows,
            page,
            perPage,
            total,
        };
    }

    const result = await pool.query({
        text: `SELECT ${PESANAN_SELECT_COLS}
               FROM pesanan
               ${whereClause}
               ORDER BY tanggal DESC, id DESC`,
        values,
    });

    return {
        items: result.rows,
        total: result.rows.length,
    };
};
*/

/**
 * Mengambil daftar pesanan dari tabel pesanan (JOIN motif) dengan filter opsional & paginasi opsional.
 * @param {object} filter - { q, motif, asal_pelanggan, dataSource, from, to, page, perPage }
 * @returns {Promise<{ items: Array<object>, total: number, page?: number, perPage?: number }>}
 */
export const ambilDaftarPesanan = async ({
    q,
    motif,
    asal_pelanggan,
    dataSource,
    from,
    to,
    page,
    perPage,
} = {}) => {
    const kondisi = [];
    const values = [];

    if (q) {
        values.push(q);
        const motifIdx = values.length;
        values.push(`%${escapeLike(q)}%`);
        const likeIdx = values.length;
        kondisi.push(`(LOWER(m.name) = LOWER($${motifIdx}) OR p.asal_pelanggan ILIKE $${likeIdx} ESCAPE '\\')`);
    }

    if (motif) {
        values.push(motif);
        kondisi.push(`LOWER(m.name) = LOWER($${values.length})`);
    }

    if (asal_pelanggan) {
        values.push(`%${escapeLike(asal_pelanggan)}%`);
        kondisi.push(`p.asal_pelanggan ILIKE $${values.length} ESCAPE '\\'`);
    }

    if (dataSource) {
        values.push(dataSource);
        kondisi.push(`p.data_source = $${values.length}`);
    }

    if (from) {
        values.push(from);
        kondisi.push(`p.tanggal >= $${values.length}`);
    }

    if (to) {
        values.push(to);
        kondisi.push(`p.tanggal <= $${values.length}`);
    }

    const whereClause = kondisi.length > 0 ? `WHERE ${kondisi.join(' AND ')}` : '';

    if (page !== undefined && perPage !== undefined) {
        const countResult = await pool.query({
            text: `SELECT COUNT(*)::int AS total
                   FROM pesanan p
                   JOIN motif m ON p.motif_id = m.id
                   ${whereClause}`,
            values,
        });
        const total = countResult.rows[0]?.total ?? 0;

        const offset = (page - 1) * perPage;
        const dataValues = [...values, perPage, offset];
        const dataResult = await pool.query({
            text: `SELECT ${PESANAN_SELECT_COLS}
                   FROM pesanan p
                   JOIN motif m ON p.motif_id = m.id
                   ${whereClause}
                   ORDER BY p.tanggal DESC, p.id DESC
                   LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
            values: dataValues,
        });

        return {
            items: dataResult.rows,
            page,
            perPage,
            total,
        };
    }

    const result = await pool.query({
        text: `SELECT ${PESANAN_SELECT_COLS}
               FROM pesanan p
               JOIN motif m ON p.motif_id = m.id
               ${whereClause}
               ORDER BY p.tanggal DESC, p.id DESC`,
        values,
    });

    return {
        items: result.rows,
        total: result.rows.length,
    };
};

/* Digantikan motif_id (tabel motif)
export const tambahPesanan = async ({ tanggal, motif, jumlah, asal_pelanggan }) => {
    const query = {
        text: `INSERT INTO pesanan (tanggal, motif, jumlah, asal_pelanggan)
               VALUES ($1, $2, $3, $4)
               RETURNING ${PESANAN_SELECT_COLS}`,
        values: [tanggal, motif, jumlah, asal_pelanggan],
    };
    const result = await pool.query(query);
    return result.rows[0];
};
*/

/**
 * Menambahkan satu pesanan baru ke tabel pesanan (INSERT).
 * @param {object} data - { tanggal, motif_id, jumlah, asal_pelanggan, dataSource }
 * @returns {Promise<object>} Baris pesanan yang baru dibuat.
 */
export const tambahPesanan = async ({ tanggal, motif_id, jumlah, asal_pelanggan, dataSource = 'real' }) => {
    const query = {
        text: `WITH inserted AS (
                   INSERT INTO pesanan (tanggal, motif_id, jumlah, asal_pelanggan, data_source)
                   VALUES ($1, $2, $3, $4, $5)
                   RETURNING *
               )
               SELECT ${PESANAN_SELECT_COLS}
               FROM inserted p
               JOIN motif m ON p.motif_id = m.id`,
        values: [tanggal, motif_id, jumlah, asal_pelanggan, dataSource],
    };
    const result = await pool.query(query);
    return result.rows[0];
};

/* Digantikan motif_id (tabel motif)
export const ubahPesanan = async (id, { tanggal, motif, jumlah, asal_pelanggan }) => {
    const query = {
        text: `UPDATE pesanan
               SET tanggal = $1, motif = $2, jumlah = $3, asal_pelanggan = $4
               WHERE id = $5
               RETURNING ${PESANAN_SELECT_COLS}`,
        values: [tanggal, motif, jumlah, asal_pelanggan, id],
    };
    const result = await pool.query(query);
    return result.rows[0] ?? null;
};
*/

/**
 * Mengubah data pesanan yang sudah ada (UPDATE).
 * @param {number|string} id - ID pesanan yang akan diubah.
 * @param {object} data - { tanggal, motif_id, jumlah, asal_pelanggan, dataSource }
 * @returns {Promise<object|null>} Baris pesanan yang sudah diperbarui, atau null jika tidak ditemukan.
 */
export const ubahPesanan = async (id, { tanggal, motif_id, jumlah, asal_pelanggan, dataSource = 'real' }) => {
    const query = {
        text: `WITH updated AS (
                   UPDATE pesanan
                   SET tanggal = $1, motif_id = $2, jumlah = $3, asal_pelanggan = $4, data_source = $5
                   WHERE id = $6
                   RETURNING *
               )
               SELECT ${PESANAN_SELECT_COLS}
               FROM updated p
               JOIN motif m ON p.motif_id = m.id`,
        values: [tanggal, motif_id, jumlah, asal_pelanggan, dataSource, id],
    };
    const result = await pool.query(query);
    return result.rows[0] ?? null;
};

/**
 * Menghapus satu pesanan berdasarkan ID (DELETE).
 * @param {number|string} id - ID pesanan yang akan dihapus.
 * @returns {Promise<{id: number}|null>} ID baris yang terhapus, atau null jika tidak ditemukan.
 */
export const hapusPesanan = async (id) => {
    const query = {
        text: `DELETE FROM pesanan
               WHERE id = $1
               RETURNING id`,
        values: [id],
    };
    const result = await pool.query(query);
    return result.rows[0] ?? null;
};

/**
 * Menyimpan banyak pesanan sekaligus ke tabel pesanan (Bulk INSERT).
 * @param {Array<object>} daftarData - Array of { tanggal, motif, jumlah, asal_pelanggan }
 * @returns {Promise<number>} Jumlah baris yang berhasil disimpan.
 */
/* Digantikan motif_id (tabel motif)
export const tambahPesananMassal = async (daftarData) => {
    if (!daftarData || daftarData.length === 0) return 0;

    // Bangun parameterisasi query dinamis: ($1,$2,$3,$4), ($5,$6,$7,$8), ...
    const nilaiParams = [];
    const placeholder = daftarData.map((item, idx) => {
        const base = idx * 4;
        nilaiParams.push(item.tanggal, item.motif, item.jumlah, item.asal_pelanggan);
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`;
    });

    const query = {
        text: `INSERT INTO pesanan (tanggal, motif, jumlah, asal_pelanggan)
               VALUES ${placeholder.join(', ')}`,
        values: nilaiParams,
    };

    const result = await pool.query(query);
    return result.rowCount;
};
*/

/**
 * Menyimpan banyak pesanan sekaligus ke tabel pesanan (Bulk INSERT).
 * @param {Array<object>} daftarData - Array of { tanggal, motif_id, jumlah, asal_pelanggan, dataSource }
 * @returns {Promise<number>} Jumlah baris yang berhasil disimpan.
 */
export const tambahPesananMassal = async (daftarData) => {
    if (!daftarData || daftarData.length === 0) return 0;

    // Bangun parameterisasi query dinamis: ($1,$2,$3,$4,$5), ($6,$7,$8,$9,$10), ...
    const nilaiParams = [];
    const placeholder = daftarData.map((item, idx) => {
        const base = idx * 5;
        nilaiParams.push(item.tanggal, item.motif_id, item.jumlah, item.asal_pelanggan, item.dataSource ?? 'real');
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
    });

    const query = {
        text: `INSERT INTO pesanan (tanggal, motif_id, jumlah, asal_pelanggan, data_source)
               VALUES ${placeholder.join(', ')}`,
        values: nilaiParams,
    };

    const result = await pool.query(query);
    return result.rowCount;
};

/**
 * Memeriksa apakah pesanan dengan ID tertentu ada di database.
 * @param {number|string} id - ID pesanan.
 * @returns {Promise<boolean>} true jika ada, false jika tidak ditemukan.
 */
export const cekPesananAda = async (id) => {
    const result = await pool.query({
        text: 'SELECT 1 FROM pesanan WHERE id = $1 LIMIT 1',
        values: [id],
    });
    return result.rows.length > 0;
};

/* Digantikan motif_id (tabel motif)
export const cekDuplikatPesanan = async (
    { tanggal, asal_pelanggan, motif, jumlah },
    kecualikanId = null
) => {
    const values = [tanggal, asal_pelanggan, motif, jumlah];
    let kondisiKecualikan = '';

    if (kecualikanId !== null && kecualikanId !== undefined) {
        values.push(kecualikanId);
        kondisiKecualikan = ` AND id <> $${values.length}`;
    }

    const result = await pool.query({
        text: `SELECT 1
               FROM pesanan
               WHERE tanggal = $1
                 AND LOWER(TRIM(asal_pelanggan)) = LOWER(TRIM($2))
                 AND LOWER(TRIM(motif)) = LOWER(TRIM($3))
                 AND jumlah = $4${kondisiKecualikan}
               LIMIT 1`,
        values,
    });

    return result.rows.length > 0;
};
*/

/**
 * Memeriksa apakah sudah ada pesanan dengan kombinasi tanggal, asal_pelanggan,
 * motif_id, dan jumlah yang sama (mengabaikan huruf besar/kecil dan spasi di ujung pada asal_pelanggan).
 * @param {object} data - { tanggal, asal_pelanggan, motif_id, jumlah }
 * @param {number|string|null} [kecualikanId=null] - ID yang dikecualikan (untuk operasi ubah).
 * @returns {Promise<boolean>} true jika data ganda ditemukan.
 */
export const cekDuplikatPesanan = async (
    { tanggal, asal_pelanggan, motif_id, jumlah },
    kecualikanId = null
) => {
    const values = [tanggal, asal_pelanggan, motif_id, jumlah];
    let kondisiKecualikan = '';

    if (kecualikanId !== null && kecualikanId !== undefined) {
        values.push(kecualikanId);
        kondisiKecualikan = ` AND id <> $${values.length}`;
    }

    const result = await pool.query({
        text: `SELECT 1
               FROM pesanan
               WHERE tanggal = $1
                 AND LOWER(TRIM(asal_pelanggan)) = LOWER(TRIM($2))
                 AND motif_id = $3
                 AND jumlah = $4${kondisiKecualikan}
               LIMIT 1`,
        values,
    });

    return result.rows.length > 0;
};

/* Digantikan motif_id (tabel motif)
export const cariDuplikatPesananMassal = async (daftarData) => {
    if (!daftarData || daftarData.length === 0) return [];

    const nilaiParams = [];
    const placeholder = daftarData.map((item, idx) => {
        const base = idx * 4;
        nilaiParams.push(item.tanggal, item.asal_pelanggan, item.motif, item.jumlah);
        return `($${base + 1}::date, $${base + 2}::text, $${base + 3}::text, $${base + 4}::int)`;
    });

    const result = await pool.query({
        text: `SELECT DISTINCT
                   TO_CHAR(p.tanggal, 'YYYY-MM-DD') AS tanggal,
                   LOWER(TRIM(p.asal_pelanggan)) AS asal_pelanggan,
                   LOWER(TRIM(p.motif)) AS motif,
                   p.jumlah
               FROM pesanan p
               JOIN (VALUES ${placeholder.join(', ')}) AS v(tanggal, asal_pelanggan, motif, jumlah)
                 ON p.tanggal = v.tanggal
                AND LOWER(TRIM(p.asal_pelanggan)) = LOWER(TRIM(v.asal_pelanggan))
                AND LOWER(TRIM(p.motif)) = LOWER(TRIM(v.motif))
                AND p.jumlah = v.jumlah`,
        values: nilaiParams,
    });

    return result.rows;
};
*/

/**
 * Mencari kombinasi pesanan yang sudah ada di database untuk sekumpulan data impor.
 * @param {Array<object>} daftarData - Array of { tanggal, asal_pelanggan, motif_id, jumlah }
 * @returns {Promise<Array<object>>} Daftar kombinasi yang sudah ada di database (ternormalisasi).
 */
export const cariDuplikatPesananMassal = async (daftarData) => {
    if (!daftarData || daftarData.length === 0) return [];

    const nilaiParams = [];
    const placeholder = daftarData.map((item, idx) => {
        const base = idx * 4;
        nilaiParams.push(item.tanggal, item.asal_pelanggan, item.motif_id, item.jumlah);
        return `($${base + 1}::date, $${base + 2}::text, $${base + 3}::int, $${base + 4}::int)`;
    });

    const result = await pool.query({
        text: `SELECT DISTINCT
                   TO_CHAR(p.tanggal, 'YYYY-MM-DD') AS tanggal,
                   LOWER(TRIM(p.asal_pelanggan)) AS asal_pelanggan,
                   p.motif_id,
                   p.jumlah
               FROM pesanan p
               JOIN (VALUES ${placeholder.join(', ')}) AS v(tanggal, asal_pelanggan, motif_id, jumlah)
                 ON p.tanggal = v.tanggal
                AND LOWER(TRIM(p.asal_pelanggan)) = LOWER(TRIM(v.asal_pelanggan))
                AND p.motif_id = v.motif_id
                AND p.jumlah = v.jumlah`,
        values: nilaiParams,
    });

    return result.rows;
};

// ─────────────────────────────────────────────────────────────────────────────
// DATA LAYER: Lupa & Atur Ulang Kata Sandi
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mencari user berdasarkan email (pencocokan case-insensitive dan di-trim).
 * @param {string} email
 * @param {object} [client=pool]
 * @returns {Promise<{ id: number, username: string, email: string } | null>}
 */
export const cariUserBerdasarkanEmail = async (email, client = pool) => {
    const result = await client.query({
        text: `SELECT id, username, email
               FROM users
               WHERE LOWER(TRIM(email)) = LOWER(TRIM($1))
               LIMIT 1`,
        values: [email],
    });
    return result.rows[0] ?? null;
};

/**
 * Menyimpan hash token atur ulang kata sandi baru ke tabel reset_sandi.
 * @param {{ userId: number, tokenHash: string, expiresAt: Date }} data
 * @param {object} [client=pool]
 * @returns {Promise<{ id: number }>}
 */
export const simpanTokenReset = async ({ userId, tokenHash, expiresAt }, client = pool) => {
    const result = await client.query({
        text: `INSERT INTO reset_sandi (user_id, token_hash, expires_at)
               VALUES ($1, $2, $3)
               RETURNING id`,
        values: [userId, tokenHash, expiresAt],
    });
    return result.rows[0];
};

/**
 * Menghanguskan seluruh token aktif milik user (menandai used_at = NOW()).
 * @param {number} userId
 * @param {object} [client=pool]
 * @returns {Promise<void>}
 */
export const hanguskanTokenAktifUser = async (userId, client = pool) => {
    await client.query({
        text: `UPDATE reset_sandi
               SET used_at = NOW()
               WHERE user_id = $1
                 AND used_at IS NULL`,
        values: [userId],
    });
};

/**
 * Mencari token reset yang valid (cocok dengan hash, belum dipakai, belum kedaluwarsa).
 * @param {string} tokenHash
 * @param {object} [client=pool]
 * @returns {Promise<{ id: number, user_id: number, expires_at: Date } | null>}
 */
export const cariTokenValidBerdasarkanHash = async (tokenHash, client = pool) => {
    const result = await client.query({
        text: `SELECT id, user_id, expires_at
               FROM reset_sandi
               WHERE token_hash = $1
                 AND used_at IS NULL
                 AND expires_at > NOW()
               LIMIT 1
               FOR UPDATE`,
        values: [tokenHash],
    });
    return result.rows[0] ?? null;
};

/**
 * Menandai satu token reset sebagai sudah dipakai.
 * @param {number} tokenId
 * @param {object} [client=pool]
 * @returns {Promise<void>}
 */
export const tandaiTokenTerpakai = async (tokenId, client = pool) => {
    await client.query({
        text: `UPDATE reset_sandi
               SET used_at = NOW()
               WHERE id = $1`,
        values: [tokenId],
    });
};

/**
 * Mengubah password_hash milik user berdasarkan ID.
 * @param {number} userId
 * @param {string} passwordHash
 * @param {object} [client=pool]
 * @returns {Promise<void>}
 */
export const ubahPasswordUser = async (userId, passwordHash, client = pool) => {
    await client.query({
        text: `UPDATE users
               SET password_hash = $1
               WHERE id = $2`,
        values: [passwordHash, userId],
    });
};

/**
 * Menghapus baris token reset yang sudah kedaluwarsa sebagai pembersihan berkala.
 * @param {object} [client=pool]
 * @returns {Promise<number>} Jumlah baris yang dihapus.
 */
export const hapusTokenKedaluwarsa = async (client = pool) => {
    const result = await client.query({
        text: `DELETE FROM reset_sandi
               WHERE expires_at <= NOW()`,
    });
    return result.rowCount ?? 0;
};
