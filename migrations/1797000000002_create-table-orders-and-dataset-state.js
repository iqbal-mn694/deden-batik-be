
/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * Migrasi 2: Enum data_source, tabel orders, tabel dataset_state, serta trigger pelacakan versi dataset.
 *
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
    pgm.createType('data_source', ['real', 'dummy']);

    pgm.createTable('orders', {
        id: {
            type: 'uuid',
            primaryKey: true,
            default: pgm.func('gen_random_uuid()'),
        },
        order_date: {
            type: 'date',
            notNull: true,
        },
        motif: {
            type: 'varchar(60)',
            notNull: true,
            check: "btrim(motif) <> ''",
        },
        color: {
            type: 'varchar(60)',
            check: "color IS NULL OR btrim(color) <> ''",
        },
        quantity: {
            type: 'integer',
            notNull: true,
            check: 'quantity >= 1 AND quantity <= 100000',
        },
        customer_city: {
            type: 'varchar(60)',
            notNull: true,
            check: "btrim(customer_city) <> ''",
        },
        note_ref: {
            type: 'varchar(40)',
            check: "note_ref IS NULL OR btrim(note_ref) <> ''",
        },
        data_source: {
            type: 'data_source',
            notNull: true,
            default: 'real',
        },
        created_at: {
            type: 'timestamptz',
            notNull: true,
            default: pgm.func('now()'),
        },
        updated_at: {
            type: 'timestamptz',
            notNull: true,
            default: pgm.func('now()'),
        },
    });

    pgm.sql('CREATE INDEX orders_order_date_idx ON orders (order_date DESC);');
    pgm.createIndex('orders', 'motif', { name: 'orders_motif_idx' });
    pgm.createIndex('orders', 'customer_city', { name: 'orders_customer_city_idx' });
    pgm.createIndex('orders', 'note_ref', {
        name: 'orders_note_ref_idx',
        where: 'note_ref IS NOT NULL',
    });
    pgm.createIndex('orders', ['data_source', 'order_date'], {
        name: 'orders_source_date_idx',
    });

    pgm.createTable('dataset_state', {
        id: {
            type: 'smallint',
            primaryKey: true,
            default: 1,
            check: 'id = 1',
        },
        version: {
            type: 'bigint',
            notNull: true,
            default: 0,
        },
        changed_at: {
            type: 'timestamptz',
            notNull: true,
            default: pgm.func('now()'),
        },
    });

    pgm.sql('INSERT INTO dataset_state (id) VALUES (1);');

    pgm.sql(`
        CREATE FUNCTION bump_dataset_version() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            UPDATE dataset_state SET version = version + 1, changed_at = now() WHERE id = 1;
            RETURN NULL;
        END;
        $$;
    `);

    pgm.sql(`
        CREATE TRIGGER orders_bump_dataset_version
            AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON orders
            FOR EACH STATEMENT EXECUTE FUNCTION bump_dataset_version();
    `);

    pgm.sql(`
        CREATE TRIGGER orders_set_updated_at
            BEFORE UPDATE ON orders
            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
    pgm.sql('DROP TRIGGER IF EXISTS orders_set_updated_at ON orders;');
    pgm.sql('DROP TRIGGER IF EXISTS orders_bump_dataset_version ON orders;');
    pgm.sql('DROP FUNCTION IF EXISTS bump_dataset_version();');
    pgm.dropTable('dataset_state');
    pgm.dropTable('orders');
    pgm.dropType('data_source');
};
