// Definisi OpenAPI untuk Swagger UI.
// Server dijalankan dari src/server.js dan menerima .env lewat dotenv/config.
const port = process.env.PORT || '3000';

const pesananSchema = {
    type: 'object',
    required: ['tanggal', 'motif', 'jumlah', 'asal_pelanggan'],
    properties: {
        tanggal: {
            type: 'string',
            format: 'date',
            description: 'Tanggal pesanan (YYYY-MM-DD), tidak boleh di masa depan.',
            example: '2024-08-17',
        },
        motif: {
            type: 'string',
            minLength: 2,
            maxLength: 100,
            description: 'Motif batik yang dipesan.',
            example: 'Kawung',
        },
        jumlah: {
            type: 'integer',
            minimum: 1,
            description: 'Jumlah kain yang dipesan.',
            example: 5,
        },
        asal_pelanggan: {
            type: 'string',
            minLength: 2,
            maxLength: 100,
            description: 'Asal kota/daerah pelanggan.',
            example: 'Solo',
        },
        dataSource: {
            type: 'string',
            enum: ['real', 'dummy'],
            default: 'real',
            description: 'Sumber data pesanan (opsional di request, default "real").',
            example: 'real',
        },
    },
};

const responsBerhasil = (deskripsi) => ({
    description: deskripsi,
    content: {
        'application/json': {
            schema: {
                type: 'object',
                properties: {
                    status: { type: 'string', example: 'berhasil' },
                    pesan: { type: 'string' },
                    data: { type: 'object' },
                },
            },
        },
    },
});

const swaggerDocument = {
    openapi: '3.0.0',
    info: {
        title: 'API Penjualan dan Penyimpanan Data Batik Deden',
        version: '1.0.0',
        description:
            'REST API untuk mengelola data penjualan batik. Autentikasi menggunakan token JWT melalui header Authorization: Bearer <token>.',
    },
    servers: [
        {
            url: `http://localhost:${port}/api/v1`,
            description: 'Server lokal',
        },
    ],
    tags: [
        { name: 'Autentikasi', description: 'Login dan logout admin' },
        { name: 'Motif', description: 'Daftar dan tambah motif batik' },
        { name: 'Pesanan', description: 'CRUD pesanan dan impor massal' },
    ],
    components: {
        schemas: {
            Pesanan: pesananSchema,
            Motif: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    name: { type: 'string', example: 'ondel' },
                },
            },
        },
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Token JWT yang diperoleh dari endpoint login.',
            },
        },
    },
    security: [{ bearerAuth: [] }],
    paths: {
        '/auth/login': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Login admin',
                description:
                    'Memverifikasi kredensial admin, lalu mengembalikan token JWT beserta waktu kedaluwarsanya di body respons.',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['username', 'password'],
                                properties: {
                                    username: { type: 'string', example: 'admin' },
                                    password: { type: 'string', format: 'password', example: 'rahasia123' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Login berhasil, token dan expiresAt dikembalikan di body respons.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'string', example: 'berhasil' },
                                        pesan: { type: 'string', example: 'Login berhasil.' },
                                        token: { type: 'string' },
                                        expiresAt: {
                                            type: 'string',
                                            format: 'date-time',
                                            example: '2026-12-12T11:42:14.000Z',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    401: { description: 'Username atau password salah.' },
                    400: { description: 'Data login tidak valid.' },
                },
            },
        },
        '/auth/logout': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Logout admin',
                description: 'Mengakhiri sesi logout admin (client menghapus token JWT yang tersimpan).',
                security: [],
                responses: {
                    200: { description: 'Logout berhasil.' },
                },
            },
        },
        '/auth/lupa-sandi': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Minta tautan atur ulang kata sandi',
                description:
                    'Mengirimkan tautan atur ulang kata sandi ke email admin jika email terdaftar. Respons selalu identik untuk mencegah enumerasi email.',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email'],
                                properties: {
                                    email: { type: 'string', format: 'email', example: 'admin@batikdeden.com' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Permintaan diproses (pesan identik untuk email terdaftar maupun tidak).',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'string', example: 'berhasil' },
                                        pesan: {
                                            type: 'string',
                                            example: 'Jika email terdaftar, tautan atur ulang kata sandi telah dikirim ke email Anda.',
                                        },
                                    },
                                },
                            },
                        },
                    },
                    400: { description: 'Format email tidak valid atau kosong.' },
                    429: {
                        description: 'Terlalu banyak permintaan. Menyertakan retryAfter (detik).',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'string', example: 'gagal' },
                                        pesan: { type: 'string', example: 'Terlalu banyak permintaan atur ulang kata sandi. Silakan coba lagi nanti.' },
                                        retryAfter: { type: 'integer', example: 900 },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/auth/atur-ulang-sandi': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Atur ulang kata sandi dengan token',
                description: 'Memvalidasi token reset dari email dan menyimpan kata sandi baru.',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['token', 'password'],
                                properties: {
                                    token: { type: 'string', example: 'a1b2c3d4...' },
                                    password: { type: 'string', format: 'password', minLength: 8, example: 'SandiBaru123!' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Kata sandi berhasil diperbarui.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'string', example: 'berhasil' },
                                        pesan: { type: 'string', example: 'Kata sandi berhasil diperbarui. Silakan login kembali.' },
                                    },
                                },
                            },
                        },
                    },
                    400: { description: 'Token tidak valid/kedaluwarsa atau kata sandi tidak memenuhi syarat.' },
                },
            },
        },
        '/motif': {
            get: {
                tags: ['Motif'],
                summary: 'Ambil daftar motif',
                description: 'Mengambil seluruh motif batik terdaftar, diurutkan berdasarkan abjad.',
                responses: {
                    200: {
                        description: 'Daftar motif berhasil diambil.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        items: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Motif' },
                                        },
                                        total: { type: 'integer', example: 10 },
                                    },
                                },
                            },
                        },
                    },
                    401: { description: 'Belum login atau sesi habis.' },
                    503: { description: 'Database tidak tersedia.' },
                },
            },
            post: {
                tags: ['Motif'],
                summary: 'Tambah motif baru',
                description: 'Menambahkan motif batik baru (nama dinormalisasi ke huruf kecil dan spasi tunggal).',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['name'],
                                properties: {
                                    name: { type: 'string', minLength: 2, maxLength: 100, example: 'ondel' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    201: responsBerhasil('Motif berhasil ditambahkan.'),
                    400: { description: 'Input tidak valid (errors.name).' },
                    401: { description: 'Belum login atau sesi habis.' },
                    409: { description: 'Motif sudah ada.' },
                    503: { description: 'Database tidak tersedia.' },
                },
            },
        },
        '/pesanan': {
            get: {
                tags: ['Pesanan'],
                summary: 'Ambil daftar pesanan',
                description:
                    'Mengambil daftar pesanan dengan filter opsional (q, motif, asal/asal_pelanggan, dataSource, from, to) dan paginasi opsional (page, perPage).',
                parameters: [
                    { name: 'q', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Kata kunci pencarian pada motif atau asal pelanggan.' },
                    { name: 'motif', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Filter nama motif persis (case-insensitive).' },
                    { name: 'asal', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Alias filter asal daerah pelanggan (case-insensitive).' },
                    { name: 'asal_pelanggan', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Filter asal daerah pelanggan (case-insensitive).' },
                    { name: 'dataSource', in: 'query', schema: { type: 'string', enum: ['real', 'dummy'] }, description: 'Filter sumber data pesanan ("real" atau "dummy").' },
                    { name: 'from', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Tanggal awal (YYYY-MM-DD).' },
                    { name: 'to', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Tanggal akhir (YYYY-MM-DD).' },
                    { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 }, description: 'Nomor halaman (opsional).' },
                    { name: 'perPage', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, description: 'Jumlah data per halaman (opsional, maks 100).' },
                ],
                responses: {
                    200: {
                        description: 'Daftar pesanan berhasil diambil.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        items: { type: 'array', items: { $ref: '#/components/schemas/Pesanan' } },
                                        page: { type: 'integer', example: 1 },
                                        perPage: { type: 'integer', example: 10 },
                                        total: { type: 'integer', example: 25 },
                                    },
                                },
                            },
                        },
                    },
                    400: { description: 'Parameter query tidak valid.' },
                    401: { description: 'Token tidak ada atau tidak valid.' },
                },
            },
            post: {
                tags: ['Pesanan'],
                summary: 'Tambah satu pesanan',
                description: 'Menyimpan satu data penjualan batik. Membutuhkan token yang valid.',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/Pesanan' },
                        },
                    },
                },
                responses: {
                    201: responsBerhasil('Pesanan berhasil ditambahkan.'),
                    400: { description: 'Data pesanan tidak valid.' },
                    401: { description: 'Token tidak ada atau tidak valid.' },
                    409: { description: 'Data pesanan yang sama sudah ada.' },
                },
            },
        },
        '/pesanan/{id}': {
            put: {
                tags: ['Pesanan'],
                summary: 'Ubah satu pesanan berdasarkan ID',
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'integer', minimum: 1 },
                        description: 'ID pesanan yang akan diubah.',
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/Pesanan' },
                        },
                    },
                },
                responses: {
                    200: responsBerhasil('Pesanan berhasil diperbarui.'),
                    400: { description: 'ID atau data pesanan tidak valid.' },
                    401: { description: 'Token tidak ada atau tidak valid.' },
                    404: { description: 'Pesanan dengan ID tersebut tidak ditemukan.' },
                    409: { description: 'Data pesanan yang sama sudah ada.' },
                },
            },
            delete: {
                tags: ['Pesanan'],
                summary: 'Hapus satu pesanan berdasarkan ID',
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'integer', minimum: 1 },
                        description: 'ID pesanan yang akan dihapus.',
                    },
                ],
                responses: {
                    200: responsBerhasil('Pesanan berhasil dihapus.'),
                    400: { description: 'ID tidak valid.' },
                    401: { description: 'Token tidak ada atau tidak valid.' },
                    404: { description: 'Pesanan dengan ID tersebut tidak ditemukan.' },
                },
            },
        },
        '/pesanan/impor': {
            post: {
                tags: ['Pesanan'],
                summary: 'Impor banyak pesanan dari file Excel/CSV',
                description:
                    'Mengunggah file Excel (.xlsx) atau CSV berisi banyak baris pesanan. Setiap baris divalidasi; baris valid disimpan, baris gagal dilaporkan.',
                requestBody: {
                    required: true,
                    content: {
                        'multipart/form-data': {
                            schema: {
                                type: 'object',
                                required: ['file'],
                                properties: {
                                    file: {
                                        type: 'string',
                                        format: 'binary',
                                        description: 'File Excel (.xlsx) atau CSV berisi data pesanan.',
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    207: {
                        description: 'Proses impor selesai (sebagian baris mungkin gagal).',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'string', example: 'selesai' },
                                        ringkasan: { type: 'object' },
                                        skipped: { type: 'array', items: { type: 'object' } },
                                        detail_gagal: { type: 'array', items: { type: 'object' } },
                                    },
                                },
                            },
                        },
                    },
                    400: { description: 'File kosong, kolom tidak sesuai, atau melebihi 100 baris.' },
                    401: { description: 'Token tidak ada atau tidak valid.' },
                    413: { description: 'Ukuran file melebihi batas maksimal 5 MB.' },
                    415: { description: 'Tipe file tidak didukung (hanya .xlsx, .xls, .csv).' },
                },
            },
        },
    },
};

export default swaggerDocument;
