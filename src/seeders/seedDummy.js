import 'dotenv/config';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';
import { normalisasiNamaMotif } from '../validator.js';

const DUMMY_MOTIFS = [
    'parang rusak',
    'mega mendung',
    'kawung',
    'sekar jagad',
    'sido mukti',
    'truntum',
];

const DUMMY_PESANAN = [
    { tanggal: '2026-01-05', motif: 'parang rusak', jumlah: 12, asal_pelanggan: 'Yogyakarta' },
    { tanggal: '2026-01-12', motif: 'mega mendung', jumlah: 8, asal_pelanggan: 'Cirebon' },
    { tanggal: '2026-01-20', motif: 'kawung', jumlah: 15, asal_pelanggan: 'Solo' },
    { tanggal: '2026-02-03', motif: 'sekar jagad', jumlah: 6, asal_pelanggan: 'Jakarta' },
    { tanggal: '2026-02-14', motif: 'sido mukti', jumlah: 20, asal_pelanggan: 'Semarang' },
    { tanggal: '2026-02-22', motif: 'truntum', jumlah: 10, asal_pelanggan: 'Bandung' },
    { tanggal: '2026-03-04', motif: 'parang rusak', jumlah: 5, asal_pelanggan: 'Surabaya' },
    { tanggal: '2026-03-18', motif: 'mega mendung', jumlah: 14, asal_pelanggan: 'Bekasi' },
    { tanggal: '2026-04-02', motif: 'kawung', jumlah: 9, asal_pelanggan: 'Yogyakarta' },
    { tanggal: '2026-04-15', motif: 'sido mukti', jumlah: 18, asal_pelanggan: 'Solo' },
];

const DUMMY_ADMIN = {
    username: 'admin_dummy',
    email: 'admin.dummy@example.com',
    password: 'password123',
};

const jalankanSeedDummy = async () => {
    const env = process.env.NODE_ENV;
    if (env !== 'development') {
        console.error(
            `Dibatalkan: seed-dummy hanya boleh dijalankan saat NODE_ENV=development (saat ini: "${env ?? 'tidak diset'}").`,
        );
        process.exitCode = 1;
        await pool.end();
        return;
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Seed motif dummy (idempoten)
        const petaMotif = new Map();
        let motifBaru = 0;

        for (const namaMentah of DUMMY_MOTIFS) {
            const nama = normalisasiNamaMotif(namaMentah);
            const insertRes = await client.query(
                `INSERT INTO motif (name, data_source)
                 VALUES ($1, 'dummy')
                 ON CONFLICT (LOWER(name)) DO NOTHING
                 RETURNING id`,
                [nama],
            );

            if (insertRes.rowCount > 0) {
                motifBaru += 1;
                petaMotif.set(nama, insertRes.rows[0].id);
            } else {
                const selectRes = await client.query(
                    'SELECT id FROM motif WHERE LOWER(name) = LOWER($1) LIMIT 1',
                    [nama],
                );
                petaMotif.set(nama, selectRes.rows[0].id);
            }
        }

        // 2. Seed pesanan dummy (idempoten berdasarkan tanggal, motif_id, jumlah, asal_pelanggan)
        let pesananBaru = 0;

        for (const item of DUMMY_PESANAN) {
            const motifId = petaMotif.get(normalisasiNamaMotif(item.motif));
            const cekRes = await client.query(
                `SELECT id FROM pesanan
                 WHERE tanggal = $1
                   AND motif_id = $2
                   AND jumlah = $3
                   AND LOWER(asal_pelanggan) = LOWER($4)
                 LIMIT 1`,
                [item.tanggal, motifId, item.jumlah, item.asal_pelanggan],
            );

            if (cekRes.rowCount === 0) {
                await client.query(
                    `INSERT INTO pesanan (tanggal, motif_id, jumlah, asal_pelanggan, data_source)
                     VALUES ($1, $2, $3, $4, 'dummy')`,
                    [item.tanggal, motifId, item.jumlah, item.asal_pelanggan],
                );
                pesananBaru += 1;
            }
        }

        // 3. Seed akun admin dummy (idempoten)
        const passwordHash = await bcrypt.hash(DUMMY_ADMIN.password, 10);
        const userRes = await client.query(
            `INSERT INTO users (username, email, password_hash)
             VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING
             RETURNING id`,
            [DUMMY_ADMIN.username, DUMMY_ADMIN.email, passwordHash],
        );

        await client.query('COMMIT');

        console.log('Seed dummy selesai (NODE_ENV=development):');
        console.log(`- Motif baru ditambahkan   : ${motifBaru} (total daftar dummy: ${DUMMY_MOTIFS.length})`);
        console.log(`- Pesanan baru ditambahkan : ${pesananBaru} (total daftar dummy: ${DUMMY_PESANAN.length})`);
        console.log(
            userRes.rowCount > 0
                ? `- Akun admin dummy dibuat  : username="${DUMMY_ADMIN.username}", password="${DUMMY_ADMIN.password}"`
                : `- Akun admin dummy         : sudah ada (dilewati)`,
        );
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Gagal menjalankan seed dummy:', err.message);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
};

jalankanSeedDummy();
