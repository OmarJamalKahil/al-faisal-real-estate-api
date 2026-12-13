import {
  BadRequestException,
  ConflictException,
  Injectable,
  Module,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import { databasePool } from '../database';

@Injectable()
export class CatalogDb implements OnModuleDestroy {
  readonly pool = databasePool();
  async rows(sql: string, args: unknown[] = []) {
    try {
      return (await this.pool.query(sql, args)).rows;
    } catch (e) {
      if (e.code === '23505' || e.code === '23503')
        throw new ConflictException('Duplicate value or conflicting reference');
      if (['23514', '22007', '22008', '22003', '22P02'].includes(e.code))
        throw new BadRequestException(
          'Invalid field value or field combination',
        );
      throw e;
    }
  }
  async one(sql: string, args: unknown[] = []) {
    const [row] = await this.rows(sql, args);
    if (!row) throw new NotFoundException();
    return row;
  }
  async onModuleDestroy() {
    await this.pool.end();
  }
}
@Module({ providers: [CatalogDb], exports: [CatalogDb] })
export class CatalogDbModule {}

export function assignments(body: Record<string, unknown>, offset: number) {
  // Callers pass only fields allowed by the corresponding JSON schema.
  return Object.keys(body)
    .map((field, index) => field + ' = $' + (offset + index))
    .join(', ');
}
export const owned =
  'SELECT p.id FROM properties p JOIN admins a ON a.id=p.created_by WHERE p.id=$1 AND a.office_id=$2';
