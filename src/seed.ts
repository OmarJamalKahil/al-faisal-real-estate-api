import { databasePool } from './database';
import { hashPassword } from './admins/admins.service';

export async function seed() {
  const pool = databasePool();
  try {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock(827342)');
      await db.query(
        'CREATE TABLE IF NOT EXISTS seed_history (name text PRIMARY KEY)',
      );
      const marker = await db.query(
        "INSERT INTO seed_history VALUES ('platform-admin-v1') ON CONFLICT DO NOTHING RETURNING name",
      );
      if (!marker.rowCount) {
        await db.query('COMMIT');
        return 'Already initialized';
      }
      const existing = await db.query(
        "SELECT id FROM admins WHERE role='platform' LIMIT 1",
      );
      if (!existing.rowCount) {
        const password = process.env.PLATFORM_ADMIN_PASSWORD || '';
        const username =
          process.env.PLATFORM_ADMIN_USERNAME || 'platform-admin';
        if (
          password.length < 12 ||
          password.length > 256 ||
          !/^\S{1,100}$/.test(username)
        )
          throw new Error(
            'Provide PLATFORM_ADMIN_PASSWORD (12-256 characters) and a valid PLATFORM_ADMIN_USERNAME',
          );
        await db.query(
          "INSERT INTO admins(role,office_id,username,password_hash) VALUES ('platform',NULL,$1,$2)",
          [username, await hashPassword(password)],
        );
      }
      await db.query(
        "INSERT INTO areas(name) VALUES ('دمشق'),('ريف دمشق') ON CONFLICT(name) DO NOTHING",
      );
      await db.query('COMMIT');
      return existing.rowCount
        ? 'Initialized areas; existing accounts preserved'
        : 'Created platform account and initial areas';
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  } finally {
    await pool.end();
  }
}
if (require.main === module)
  seed()
    .then(console.log)
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
