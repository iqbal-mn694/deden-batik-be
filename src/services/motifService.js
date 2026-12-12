import { ambilDaftarMotif, tambahMotif } from '../penyimpanan_data_batik.js';
import { normalisasiNamaMotif } from '../validator.js';
import { ConflictError } from '../exceptions/ConflictError.js';

/**
 * Mengambil daftar seluruh motif batik yang terdaftar, urut abjad.
 * @returns {Promise<{ items: Array<{ id: number, name: string }>, total: number }>}
 */
export const ambilSemuaMotif = async () => {
    const items = await ambilDaftarMotif();
    return {
        items,
        total: items.length,
    };
};

/**
 * Menambahkan motif baru setelah menormalkan namanya.
 * Menangani race condition lewat constraint unik PostgreSQL (kode 23505).
 * @param {{ name: string }} data
 * @returns {Promise<{ id: number, name: string }>}
 */
export const simpanMotif = async ({ name }) => {
    const namaNormal = normalisasiNamaMotif(name);
    try {
        return await tambahMotif(namaNormal);
    } catch (err) {
        if (err.code === '23505') {
            throw new ConflictError('Motif sudah ada.');
        }
        throw err;
    }
};
