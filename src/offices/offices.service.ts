import type { Admin } from '../admins/admins.service';
import { assignments, CatalogDb } from '../common/db';
import { ConflictException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../admins/admins.service';
@Injectable()
export class OfficesService {
  constructor(private db: CatalogDb) {}
  async provision(name: string, phone: string) {
    const username = phone.replace(/^\+/, '');
    const password = randomBytes(18).toString('base64url');
    const hash = await hashPassword(password);
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [username],
      );
      const existing = await client.query(
        "SELECT 1 FROM offices WHERE ltrim(whatsapp_number,'+')=$1 LIMIT 1",
        [username],
      );
      if (existing.rowCount)
        throw new ConflictException('Office phone already in use');
      const {
        rows: [office],
      } = await client.query(
        'INSERT INTO offices(name,whatsapp_number) VALUES ($1,$2) RETURNING *',
        [name.trim(), phone],
      );
      await client.query(
        "INSERT INTO admins(office_id,username,password_hash,role) VALUES($1,$2,$3,'office')",
        [office.id, username, hash],
      );
      await client.query('COMMIT');
      return { office, username, password };
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505')
        throw new ConflictException('Login number already in use');
      throw error;
    } finally {
      client.release();
    }
  }
  list() {
    return this.db.rows('SELECT * FROM offices ORDER BY id');
  }
  get(id: string) {
    return this.db.one('SELECT * FROM offices WHERE id=$1', [id]);
  }
  update(admin: Admin, body: Record<string, unknown>) {
    return this.db.one(
      'UPDATE offices SET ' + assignments(body, 2) + ' WHERE id=$1 RETURNING *',
      [admin.office_id, ...Object.values(body)],
    );
  }
}
