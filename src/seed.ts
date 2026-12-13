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
        "INSERT INTO seed_history VALUES ('initial-office-v1') ON CONFLICT DO NOTHING RETURNING name",
      );
      if (!marker.rowCount) {
        await db.query('COMMIT');
        return 'Already initialized';
      }
      const existing = await db.query('SELECT id FROM admins LIMIT 1');
      if (!existing.rowCount) {
        const password = process.env.ADMIN_PASSWORD || '';
        const username = process.env.SEED_USERNAME || 'owner';
        if (
          password.length < 12 ||
          password.length > 256 ||
          !/^\S{1,100}$/.test(username)
        )
          throw new Error(
            'Provide ADMIN_PASSWORD (12–256 characters) and a valid SEED_USERNAME',
          );
        const offices = await db.query(
          'SELECT id FROM offices ORDER BY id LIMIT 2',
        );
        let officeId = process.env.SEED_OFFICE_ID;
        if (!officeId && offices.rows.length > 1)
          throw new Error('Choose SEED_OFFICE_ID');
        officeId ??= offices.rows[0]?.id;
        if (!officeId) {
          const phone = process.env.OFFICE_WHATSAPP || '';
          if (!/^\+?[0-9]{7,15}$/.test(phone))
            throw new Error('Provide OFFICE_WHATSAPP with country code');
          officeId = (
            await db.query(
              'INSERT INTO offices(name,whatsapp_number) VALUES ($1,$2) RETURNING id',
              [process.env.OFFICE_NAME || 'مكتب الفيصل للعقارات', phone],
            )
          ).rows[0].id;
        }
        await db.query(
          'INSERT INTO admins(office_id,username,password_hash) VALUES ($1,$2,$3)',
          [officeId, username, await hashPassword(password)],
        );
      }
      await db.query(
        "INSERT INTO areas(name) VALUES ('دمشق'),('ريف دمشق') ON CONFLICT(name) DO NOTHING",
      );
      await db.query('COMMIT');
      return existing.rowCount
        ? 'Initialized areas; existing accounts preserved'
        : 'Created office account and initial areas';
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
