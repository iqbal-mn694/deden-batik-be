/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * Migrasi 4: Hapus kolom note_ref dan data_source dari orders,
 * enum data_source, serta data_source_filter dari summaries.
 *
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
    pgm.sql('DROP INDEX IF EXISTS orders_note_ref_idx;');
    pgm.sql('DROP INDEX IF EXISTS orders_source_date_idx;');
    pgm.dropColumn('orders', 'note_ref');
    pgm.dropColumn('orders', 'data_source');
    pgm.dropType('data_source');
    pgm.dropColumn('summaries', 'data_source_filter');
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
    pgm.createType('data_source', ['real', 'dummy']);
    pgm.addColumn('orders', {
        note_ref: {
            type: 'varchar(40)',
            check: "note_ref IS NULL OR btrim(note_ref) <> ''",
        },
        data_source: {
            type: 'data_source',
            notNull: true,
            default: 'real',
        },
    });
    pgm.sql('CREATE INDEX orders_note_ref_idx ON orders (note_ref) WHERE note_ref IS NOT NULL;');
    pgm.createIndex('orders', ['data_source', 'order_date'], {
        name: 'orders_source_date_idx',
    });
    pgm.addColumn('summaries', {
        data_source_filter: {
            type: 'varchar(10)',
            notNull: true,
            default: 'all',
            check: "data_source_filter IN ('real', 'dummy', 'all')",
        },
    });
};
