/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * Migrasi 1: Ekstensi pgcrypto, fungsi trigger set_updated_at(), dan tabel admins.
 *
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
    pgm.sql('CREATE EXTENSION IF NOT EXISTS pgcrypto;');

    pgm.sql(`
        CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            NEW.updated_at = now();
            RETURN NEW;
        END;
        $$;
    `);

    pgm.createTable('admins', {
        id: {
            type: 'uuid',
            primaryKey: true,
            default: pgm.func('gen_random_uuid()'),
        },
        username: {
            type: 'varchar(40)',
            notNull: true,
            unique: true,
            check: "btrim(username) <> ''",
        },
        display_name: {
            type: 'varchar(60)',
            notNull: true,
            default: 'Admin Deden Batik',
        },
        password_hash: {
            type: 'text',
            notNull: true,
        },
        must_change_password: {
            type: 'boolean',
            notNull: true,
            default: true,
        },
        password_changed_at: {
            type: 'timestamptz',
            notNull: true,
            default: pgm.func('now()'),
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

    pgm.sql(`
        CREATE TRIGGER admins_set_updated_at
            BEFORE UPDATE ON admins
            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);

    pgm.sql(`
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ds_readonly') THEN
                REVOKE ALL ON admins FROM ds_readonly;
            END IF;
        END $$;
    `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
    pgm.sql('DROP TRIGGER IF EXISTS admins_set_updated_at ON admins;');
    pgm.dropTable('admins');
    pgm.sql('DROP FUNCTION IF EXISTS set_updated_at();');
};
