import { databasePool } from './database';
import { seed } from './seed';

export async function seedOnce() {
  const pool = databasePool();
  try {
    const result = await pool.query(
      "SELECT 1 FROM seed_history WHERE name = 'platform-admin-v1'",
    );
    if (result.rowCount) return 'Initialization already complete';
  } finally {
    await pool.end();
  }
  // seed() rechecks the marker under a transaction lock for concurrent starts.
  return seed();
}

if (require.main === module)
  seedOnce()
    .then(console.log)
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
