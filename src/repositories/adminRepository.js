import pool from '../config/db.js';

export const ubahPasswordUser = async (userId, passwordHash, db = pool) => {
    await db.query({
        text: `UPDATE admins
               SET password_hash = $1,
                   must_change_password = false,
                   password_changed_at = NOW()
               WHERE id = $2`,
        values: [passwordHash, userId],
    });
};
