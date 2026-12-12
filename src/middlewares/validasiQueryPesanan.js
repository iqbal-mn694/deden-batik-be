import { skemaQueryPesanan } from '../validator.js';

// ─────────────────────────────────────────────────────────────────────────────
// MIDDLEWARE: Validasi query parameter GET /pesanan
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Middleware yang memvalidasi query parameter pencarian & filter pesanan.
 * Jika valid, hasil normalisasi disimpan ke req.queryPesanan dan dilanjutkan ke next().
 * Jika tidak valid, mengembalikan HTTP 400 dengan format { message, errors }.
 */
export const validasiQueryPesanan = (req, res, next) => {
    const queryMasuk = {};
    for (const [kunci, nilai] of Object.entries(req.query)) {
        // Tolak parameter array (mis. ?motif=a&motif=b) atau kosongkan string kosong untuk filter opsional
        if (nilai !== '') {
            queryMasuk[kunci] = nilai;
        }
    }

    const { error, value } = skemaQueryPesanan.validate(queryMasuk, {
        abortEarly: false,
        allowUnknown: false,
    });

    if (error) {
        const errors = {};
        for (const detail of error.details) {
            const key = detail.type === 'rentang.terbalik'
                ? 'from'
                : (detail.context?.key ?? 'query');
            if (!errors[key]) {
                errors[key] = detail.message;
            }
        }

        return res.status(400).json({
            message: 'Parameter pencarian pesanan tidak valid.',
            errors,
        });
    }

    const asal = value.asal_pelanggan || value.asal || undefined;
    const pakaiPaginasi = value.page !== undefined || value.perPage !== undefined;

    req.queryPesanan = {
        q: value.q || undefined,
        motif: value.motif || undefined,
        asal_pelanggan: asal,
        dataSource: value.dataSource || undefined,
        from: value.from || undefined,
        to: value.to || undefined,
        ...(pakaiPaginasi
            ? {
                page: value.page ?? 1,
                perPage: value.perPage ?? 10,
            }
            : {}),
    };

    next();
};
