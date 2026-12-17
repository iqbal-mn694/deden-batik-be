import Joi from 'joi';

// ─────────────────────────────────────────────────────────────────────────────
// SKEMA VALIDASI: Login admin
// ─────────────────────────────────────────────────────────────────────────────

export const skemaLogin = Joi.object({
    username: Joi.string()
        .trim()
        .min(1)
        .max(50)
        .required()
        .messages({
            'string.base': 'Username wajib diisi.',
            'string.empty': 'Username wajib diisi.',
            'string.min': 'Username wajib diisi.',
            'string.max': 'Username maksimal {#limit} karakter.',
            'any.required': 'Username wajib diisi.',
        }),

    password: Joi.string()
        .min(1)
        .max(100)
        .required()
        .messages({
            'string.base': 'Password wajib diisi.',
            'string.empty': 'Password wajib diisi.',
            'string.min': 'Password wajib diisi.',
            'string.max': 'Password maksimal {#limit} karakter.',
            'any.required': 'Password wajib diisi.',
        }),
});

// ─────────────────────────────────────────────────────────────────────────────
// SKEMA VALIDASI: Ubah kata sandi admin (PUT /auth/password)
// ─────────────────────────────────────────────────────────────────────────────

export const skemaUbahSandi = Joi.object({
    currentPassword: Joi.string()
        .min(1)
        .max(100)
        .required()
        .messages({
            'string.base': '"currentPassword" harus berupa teks.',
            'string.empty': '"currentPassword" wajib diisi.',
            'string.min': '"currentPassword" wajib diisi.',
            'string.max': '"currentPassword" maksimal {#limit} karakter.',
            'any.required': '"currentPassword" wajib diisi.',
        }),

    newPassword: Joi.string()
        .min(8)
        .invalid(Joi.ref('currentPassword'))
        .required()
        .custom((value, helpers) => {
            if (Buffer.byteLength(value, 'utf8') > 72) {
                return helpers.error('string.maxBytes');
            }
            return value;
        })
        .messages({
            'string.base': 'Password baru minimal 8 karakter.',
            'string.empty': 'Password baru minimal 8 karakter.',
            'string.min': 'Password baru minimal 8 karakter.',
            'string.maxBytes': 'Password baru maksimal 72 karakter.',
            'any.invalid': 'Password baru harus berbeda dari password lama.',
            'any.required': 'Password baru minimal 8 karakter.',
        }),

    confirmPassword: Joi.string()
        .valid(Joi.ref('newPassword'))
        .optional()
        .messages({
            'any.only': 'Konfirmasi kata sandi tidak cocok.',
            'string.base': 'Konfirmasi kata sandi harus berupa teks.',
        }),
});
