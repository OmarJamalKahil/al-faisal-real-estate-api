import type { Admin } from '../admins/admins.service';
import { assignments, CatalogDb } from '../common/db';
import { Injectable } from '@nestjs/common';
@Injectable()
export class OfficesService {
  constructor(private db: CatalogDb) {}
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
