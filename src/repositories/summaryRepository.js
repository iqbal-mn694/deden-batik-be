import pool from '../config/db.js';

export const simpanSummary = async ({
    periodFrom,
    periodTo,
    periodLabel,
    text,
    source,
    fallbackReason,
    facts,
    recommendations = [],
    forecastRunId = null,
}) => {
    const result = await pool.query({
        text: `INSERT INTO summaries (
                   period_from,
                   period_to,
                   period_label,
                   text,
                   source,
                   fallback_reason,
                   facts,
                   recommendations,
                   forecast_run_id
               )
               VALUES ($1::date, $2::date, $3, $4, $5::summary_source, $6, $7::jsonb, $8::jsonb, $9)
               RETURNING
                   id,
                   TO_CHAR(period_from, 'YYYY-MM-DD') AS period_from,
                   TO_CHAR(period_to, 'YYYY-MM-DD') AS period_to,
                   period_label,
                   text,
                   source,
                   fallback_reason,
                   facts,
                   recommendations,
                   created_at`,
        values: [
            periodFrom,
            periodTo,
            periodLabel,
            text,
            source,
            fallbackReason ?? null,
            JSON.stringify(facts),
            JSON.stringify(recommendations),
            forecastRunId,
        ],
    });
    return result.rows[0];
};

export const ambilDaftarSummary = async ({ page = 1, limit = 20 }) => {
    const offset = (page - 1) * limit;
    const [countRes, dataRes] = await Promise.all([
        pool.query('SELECT COUNT(*)::int AS total FROM summaries'),
        pool.query({
            text: `SELECT
                       id,
                       TO_CHAR(period_from, 'YYYY-MM-DD') AS period_from,
                       TO_CHAR(period_to, 'YYYY-MM-DD') AS period_to,
                       period_label,
                       text,
                       source,
                       fallback_reason,
                       facts,
                       recommendations,
                       created_at
                   FROM summaries
                   ORDER BY created_at DESC
                   LIMIT $1 OFFSET $2`,
            values: [limit, offset],
        }),
    ]);

    return {
        items: dataRes.rows,
        totalItems: countRes.rows[0]?.total ?? 0,
    };
};

export const ambilSummaryById = async (id) => {
    const result = await pool.query({
        text: `SELECT
                   id,
                   TO_CHAR(period_from, 'YYYY-MM-DD') AS period_from,
                   TO_CHAR(period_to, 'YYYY-MM-DD') AS period_to,
                   period_label,
                   text,
                   source,
                   fallback_reason,
                   facts,
                   recommendations,
                   created_at
               FROM summaries
               WHERE id = $1`,
        values: [id],
    });
    return result.rows[0] ?? null;
};
