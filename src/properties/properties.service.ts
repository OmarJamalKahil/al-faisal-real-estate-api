import { BadRequestException } from '@nestjs/common';
import type { Admin } from '../admins/admins.service';
import { assignments, CatalogDb, owned } from '../common/db';
import { Injectable } from '@nestjs/common';
@Injectable()
export class PropertiesService {
  constructor(private db: CatalogDb) {}
  list(filters: Record<string, string>) {
    const {
      q,
      min_price,
      max_price,
      limit = '25',
      offset = '0',
      ...exact
    } = filters;
    if (min_price && max_price && Number(min_price) > Number(max_price))
      throw new BadRequestException('Invalid price range');
    const args: unknown[] = [];
    const where: string[] = [];
    const bind = (v: unknown) => '$' + args.push(v);
    for (const [k, v] of Object.entries(exact))
      where.push('p.' + k + '=' + bind(v));
    if (q)
      where.push(
        "strpos(lower(p.title || ' ' || p.description),lower(" +
          bind(q) +
          '))>0',
      );
    if (min_price) where.push('p.price >= ' + bind(min_price));
    if (max_price) where.push('p.price <= ' + bind(max_price));
    return this.db.rows(
      'SELECT p.*,a.name AS area_name FROM properties p JOIN areas a ON a.id=p.area_id ' +
        (where.length ? 'WHERE ' + where.join(' AND ') : '') +
        ' ORDER BY p.published_at DESC,p.id DESC LIMIT ' +
        bind(limit) +
        ' OFFSET ' +
        bind(offset),
      args,
    );
  }
  detail(id: string) {
    return this.db.one(
      `WITH viewed AS (
      INSERT INTO property_daily_views(property_id,view_date,view_count)
      SELECT id,CURRENT_DATE,1 FROM properties WHERE id=$1 ON CONFLICT(property_id,view_date)
      DO UPDATE SET view_count=property_daily_views.view_count+1)
      SELECT p.*,a.name AS area_name,o.name AS office_name,o.whatsapp_number FROM properties p
      JOIN areas a ON a.id=p.area_id JOIN admins adm ON adm.id=p.created_by JOIN offices o ON o.id=adm.office_id WHERE p.id=$1`,
      [id],
    );
  }
  create(admin: Admin, body: Record<string, unknown>) {
    const fields = ['created_by', 'office_id', ...Object.keys(body)];
    const params = fields.map((_, i) => '$' + (i + 1));
    return this.db.one(
      'INSERT INTO properties(' +
        fields.join(',') +
        ') VALUES(' +
        params.join(',') +
        ') RETURNING *',
      [admin.id, admin.office_id, ...Object.values(body)],
    );
  }
  update(id: string, admin: Admin, body: Record<string, unknown>) {
    return this.db.one(
      'UPDATE properties SET ' +
        assignments(body, 3) +
        ',updated_at=now() WHERE id IN (' +
        owned +
        ') RETURNING *',
      [id, admin.office_id, ...Object.values(body)],
    );
  }
  async remove(id: string, admin: Admin) {
    await this.db.one(
      'DELETE FROM properties WHERE id IN (' + owned + ') RETURNING id',
      [id, admin.office_id],
    );
  }
}
