import Joi from 'joi';

const stringTanpaKontrol = Joi.string()
    .trim()
    .min(2)
    .max(100)
    .pattern(/^[^\u0000-\u001F\u007F]+$/)
    .messages({
        'string.base': '{{#label}} harus berupa teks.',
        'string.empty': '{{#label}} tidak boleh kosong.',
        'string.min': '{{#label}} minimal harus memiliki {#limit} karakter.',
        'string.max': '{{#label}} maksimal hanya boleh {#limit} karakter.',
        'string.pattern.base': '{{#label}} mengandung karakter yang tidak diizinkan.',
        'any.required': '{{#label}} wajib diisi.',
    });

/**
 * Memvalidasi string YYYY-MM-DD sebagai tanggal kalender yang sah.
 * @param {string} value
 * @returns {Date|null} Objek Date (pukul 00:00 lokal) jika valid, atau null jika meluap/tidak valid.
 */
export const parseTanggalKalender = (value) => {
    const [tahun, bulan, hari] = value.split('-').map(Number);
    const tgl = new Date(tahun, bulan - 1, hari);
    if (
        isNaN(tgl.getTime()) ||
        tgl.getFullYear() !== tahun ||
        tgl.getMonth() !== bulan - 1 ||
        tgl.getDate() !== hari
    ) {
        return null;
    }
    return tgl;
};

const filterTeksOpsional = Joi.string()
    .trim()
    .allow('')
    .max(100)
    .pattern(/^[^\u0000-\u001F\u007F]*$/)
    .messages({
        'string.base': '{{#label}} harus berupa teks.',
        'string.max': '{{#label}} maksimal hanya boleh {#limit} karakter.',
        'string.pattern.base': '{{#label}} mengandung karakter yang tidak diizinkan.',
    });

const tanggalQueryOpsional = Joi.string()
    .trim()
    .allow('')
    .pattern(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
    .custom((value, helpers) => {
        if (value === '') return value;
        if (!parseTanggalKalender(value)) {
            return helpers.error('tanggal.invalid');
        }
        return value;
    })
    .messages({
        'string.base': '{{#label}} harus berupa teks.',
        'string.pattern.name': '{{#label}} harus menggunakan format YYYY-MM-DD (contoh: 2026-12-01).',
        'tanggal.invalid': '{{#label}} bukan tanggal kalender yang valid.',
    });

const skemaDataSource = Joi.string()
    .valid('real', 'dummy')
    .messages({
        'string.base': '"dataSource" harus berupa teks.',
        'any.only': '"dataSource" hanya boleh bernilai "real" atau "dummy".',
    });

export const skemaQueryPesanan = Joi.object({
    q: filterTeksOpsional,
    motif: filterTeksOpsional,
    asal: filterTeksOpsional,
    asal_pelanggan: filterTeksOpsional,
    dataSource: skemaDataSource,
    from: tanggalQueryOpsional,
    to: tanggalQueryOpsional,
    page: Joi.number()
        .integer()
        .min(1)
        .max(100000)
        .messages({
            'number.base': '"page" harus berupa angka.',
            'number.integer': '"page" harus berupa bilangan bulat.',
            'number.min': '"page" minimal bernilai {#limit}.',
            'number.max': '"page" maksimal bernilai {#limit}.',
        }),
    perPage: Joi.number()
        .integer()
        .min(1)
        .max(100)
        .messages({
            'number.base': '"perPage" harus berupa angka.',
            'number.integer': '"perPage" harus berupa bilangan bulat.',
            'number.min': '"perPage" minimal bernilai {#limit}.',
            'number.max': '"perPage" maksimal bernilai {#limit}.',
        }),
}).custom((value, helpers) => {
    if (value.from && value.to && value.from > value.to) {
        return helpers.error('rentang.terbalik');
    }
    return value;
}).messages({
    'rentang.terbalik': 'Tanggal awal (from) tidak boleh lebih besar dari tanggal akhir (to).',
});

export const skemaPesanan = Joi.object({
    tanggal: Joi.string()
        .pattern(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
        .custom((value, helpers) => {
            const tgl = parseTanggalKalender(value);
            if (!tgl) {
                return helpers.error('tanggal.invalid');
            }

            const hariIni = new Date();
            hariIni.setHours(0, 0, 0, 0);
            if (tgl > hariIni) {
                return helpers.error('tanggal.future');
            }
            return value;
        })
        .required()
        .messages({
            'string.base': '"tanggal" harus berupa teks.',
            'string.empty': '"tanggal" tidak boleh kosong.',
            'string.pattern.name': '"tanggal" harus menggunakan format YYYY-MM-DD (contoh: 2024-08-17).',
            'tanggal.invalid': '"tanggal" bukan tanggal yang valid.',
            'tanggal.future': '"tanggal" tidak boleh berupa tanggal di masa depan.',
            'any.required': '"tanggal" wajib diisi.',
        }),

    motif: stringTanpaKontrol.required(),

    jumlah: Joi.number()
        .integer()
        .min(1)
        .max(2147483647)
        .required()
        .messages({
            'number.base': '"jumlah" harus berupa angka.',
            'number.integer': '"jumlah" harus berupa angka bulat (tidak boleh desimal).',
            'number.min': '"jumlah" minimal harus bernilai {#limit} (tidak boleh 0 atau minus).',
            'number.max': '"jumlah" maksimal bernilai {#limit}.',
            'any.required': '"jumlah" wajib diisi.',
        }),

    asal_pelanggan: stringTanpaKontrol.required(),

    dataSource: skemaDataSource.default('real'),
});

/**
 * Menormalkan nama motif: pangkas spasi ujung, rapikan spasi ganda menjadi satu, dan ubah ke huruf kecil.
 * @param {string} nama
 * @returns {string}
 */
export const normalisasiNamaMotif = (nama) =>
    String(nama).trim().replace(/\s+/g, ' ').toLowerCase();

export const skemaMotif = Joi.object({
    name: stringTanpaKontrol.required(),
});
