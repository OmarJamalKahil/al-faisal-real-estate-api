import { BadRequestException } from '@nestjs/common';
import type { Admin } from '../admins/admins.service';
import { CatalogDb, owned } from '../common/db';
import { Injectable } from '@nestjs/common';
@Injectable()
export class PropertyDailyViewsService {
  constructor(private db: CatalogDb) {}
  async stats(id: string, admin: Admin, range: { from?: string; to?: string }) {
    if (range.from && range.to && range.from > range.to)
      throw new BadRequestException('Invalid date range');
    return this.db.one(
      `SELECT t.id AS property_id, COALESCE(sum(v.view_count),0)::text AS total,
      COALESCE(jsonb_agg(jsonb_build_object('date',v.view_date,'count',v.view_count::text) ORDER BY v.view_date)
      FILTER(WHERE v.view_date IS NOT NULL),'[]') AS daily FROM (` +
        owned +
        `) t LEFT JOIN property_daily_views v ON v.property_id=t.id
      AND ($3::date IS NULL OR v.view_date >= $3) AND ($4::date IS NULL OR v.view_date <= $4) GROUP BY t.id`,
      [id, admin.office_id, range.from ?? null, range.to ?? null],
    );
  }
}
