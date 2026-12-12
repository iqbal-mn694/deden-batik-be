import { skemaMotif } from '../validator.js';

// ─────────────────────────────────────────────────────────────────────────────
// MIDDLEWARE: Validasi body request motif
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Middleware yang memvalidasi payload motif menggunakan skemaMotif (Joi).
 * Jika valid, hasil validasi disimpan ke req.dataMotif dan dilanjutkan ke next().
 * Jika tidak valid, mengembalikan respons 400 berbentuk { message, errors }.
 */
export const validasiMotif = (req, res, next) => {
    const payload = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const { error, value } = skemaMotif.validate(payload, { abortEarly: false });

    if (error) {
        const errors = {};
        for (const detail of error.details) {
            const key = detail.context?.key ?? 'name';
            if (!errors[key]) {
                errors[key] = detail.message;
            }
        }
        return res.status(400).json({
            message: 'Data motif tidak valid.',
            errors,
        });
    }

    req.dataMotif = value;
    next();
};
