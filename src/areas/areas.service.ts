import { CatalogDb } from '../common/db';
import { Injectable } from '@nestjs/common';
@Injectable()
export class AreasService {
  constructor(private db: CatalogDb) {}
  list() {
    return this.db.rows('SELECT * FROM areas ORDER BY name,id');
  }
  add(body: { name: string }) {
    return this.db.one('INSERT INTO areas(name) VALUES($1) RETURNING *', [
      body.name.trim(),
    ]);
  }
  rename(id: string, body: { name: string }) {
    return this.db.one('UPDATE areas SET name=$2 WHERE id=$1 RETURNING *', [
      id,
      body.name.trim(),
    ]);
  }
  async remove(id: string) {
    await this.db.one('DELETE FROM areas WHERE id=$1 RETURNING id', [id]);
  }
}
