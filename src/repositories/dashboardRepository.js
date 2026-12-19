import pool from '../config/db.js';

/**
 * Mengambil rentang tanggal min/max dari tabel orders.
 */
export const ambilRentangTanggalPesanan = async () => {
    const result = await pool.query({
        text: `SELECT
                   TO_CHAR(MIN(o.order_date), 'YYYY-MM-DD') AS min_date,
                   TO_CHAR(MAX(o.order_date), 'YYYY-MM-DD') AS max_date
               FROM orders o`,
    });
    return result.rows[0] ?? { min_date: null, max_date: null };
};

/**
 * Mengambil seluruh data agregasi dashboard dari tabel orders.
 */
export const ambilAgregasiDashboard = async ({ from, to }) => {
    const values = [from, to];
    const kondisi = ['o.order_date >= $1::date', 'o.order_date <= $2::date'];
    const whereClause = `WHERE ${kondisi.join(' AND ')}`;

    const [ringkasanRes, motifRes, kotaRes, trenRes] = await Promise.all([
        pool.query({
            text: `SELECT
                       COALESCE(SUM(o.quantity), 0)::int AS total_quantity,
                       COUNT(*)::int AS total_order_lines
                   FROM orders o
                   ${whereClause}`,
            values,
        }),
        pool.query({
            text: `SELECT
                       o.motif AS motif,
                       SUM(o.quantity)::int AS quantity,
                       COUNT(*)::int AS order_lines
                   FROM orders o
                   ${whereClause}
                   GROUP BY o.motif
                   ORDER BY quantity DESC, o.motif ASC`,
            values,
        }),
        pool.query({
            text: `SELECT
                       o.customer_city AS customer_city,
                       SUM(o.quantity)::int AS quantity,
                       COUNT(*)::int AS order_lines
                   FROM orders o
                   ${whereClause}
                   GROUP BY o.customer_city
                   ORDER BY quantity DESC, o.customer_city ASC`,
            values,
        }),
        pool.query({
            text: `SELECT
                       TO_CHAR(date_trunc('month', o.order_date), 'YYYY-MM') AS month,
                       SUM(o.quantity)::int AS quantity,
                       COUNT(*)::int AS order_lines
                   FROM orders o
                   ${whereClause}
                   GROUP BY 1
                   ORDER BY 1 ASC`,
            values,
        }),
    ]);

    return {
        ringkasan: ringkasanRes.rows[0],
        motifs: motifRes.rows,
        cities: kotaRes.rows,
        monthlyTrend: trenRes.rows,
    };
};
