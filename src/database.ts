import { existsSync } from 'node:fs';
import { Pool } from 'pg';

if (existsSync('.env')) process.loadEnvFile('.env');

export function databasePool() {
  if (process.env.DATABASE_URL)
    return new Pool({ connectionString: process.env.DATABASE_URL });
  return new Pool({
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || process.env.DB_PORT || 5433),
    database: process.env.PGDATABASE || 'al_faisal',
    user: process.env.PGUSER || 'al_faisal',
    password: process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD,
  });
}
