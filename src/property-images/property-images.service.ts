import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Admin } from '../admins/admins.service';
import { CatalogDb, owned } from '../common/db';

import { ImageStorage } from './image-storage.service';
@Injectable()
export class PropertyImagesService {
  constructor(
    private db: CatalogDb,
    private storage: ImageStorage,
  ) {}
  async list(id: string) {
    await this.db.one('SELECT id FROM properties WHERE id=$1', [id]);
    const rows = await this.db.rows(
      'SELECT * FROM property_images WHERE property_id=$1 ORDER BY sort_order',
      [id],
    );
    return rows.map((i) => ({ ...i, url: this.storage.url(i.storage_path) }));
  }
  async upload(id: string, admin: Admin, file?: { buffer: Buffer }) {
    const bytes = file?.buffer;
    if (!bytes) throw new BadRequestException('Image file required');
    let ext: string;
    if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
      ext = 'png';
    else if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')))
      ext = 'jpeg';
    else if (
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP'
    )
      ext = 'webp';
    else throw new BadRequestException('Expected PNG, JPEG or WebP');
    await this.db.one(owned, [id, admin.office_id]);
    const path = id + '/' + randomUUID() + '.' + ext;
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const lock = await client.query(owned + ' FOR UPDATE OF p', [
        id,
        admin.office_id,
      ]);
      if (!lock.rowCount) throw new BadRequestException('Property removed');
      await this.storage.send('POST', path, bytes, 'image/' + ext);
      const { rows } = await client.query(
        'INSERT INTO property_images(property_id,storage_path,sort_order) SELECT $1,$2,coalesce(max(sort_order),-1)+1 FROM property_images WHERE property_id=$1 RETURNING *',
        [id, path],
      );
      await client.query('COMMIT');
      return { ...rows[0], url: this.storage.url(path) };
    } catch (e) {
      await client.query('ROLLBACK');
      await client.query(
        'INSERT INTO storage_deletions SELECT $1::text WHERE NOT EXISTS (SELECT 1 FROM property_images WHERE storage_path=$1) ON CONFLICT DO NOTHING',
        [path],
      );
      throw e;
    } finally {
      client.release();
    }
  }
  order(
    id: string,
    imageId: string,
    admin: Admin,
    body: { sort_order: number },
  ) {
    return this.db.one(
      'UPDATE property_images SET sort_order=$4 WHERE property_id IN (' +
        owned +
        ') AND id=$3 RETURNING *',
      [id, admin.office_id, imageId, body.sort_order],
    );
  }
  async remove(id: string, imageId: string, admin: Admin) {
    await this.db.one(
      'DELETE FROM property_images WHERE property_id IN (' +
        owned +
        ') AND id=$3 RETURNING id',
      [id, admin.office_id, imageId],
    );
    await this.storage.clean();
  }
}
