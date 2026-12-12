import { ambilSemuaMotif, simpanMotif } from '../services/motifService.js';

/**
 * GET /api/v1/motif
 * Mengembalikan daftar seluruh motif terdaftar, urut abjad.
 */
export const handleAmbilMotif = async (req, res, next) => {
    try {
        const hasil = await ambilSemuaMotif();
        return res.status(200).json(hasil);
    } catch (err) {
        return next(err);
    }
};

/**
 * POST /api/v1/motif
 * Menambahkan motif baru (payload sudah divalidasi oleh validasiMotif di req.dataMotif).
 */
export const handleTambahMotif = async (req, res, next) => {
    try {
        const motifBaru = await simpanMotif(req.dataMotif);
        return res.status(201).json({
            status: 'berhasil',
            pesan: 'Motif berhasil ditambahkan.',
            data: motifBaru,
        });
    } catch (err) {
        return next(err);
    }
};
