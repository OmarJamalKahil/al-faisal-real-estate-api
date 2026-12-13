import {
  BadGatewayException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CatalogDb } from '../common/db';

@Injectable()
export class ImageStorage implements OnModuleInit, OnModuleDestroy {
  constructor(private db: CatalogDb) {}
  private timer?: NodeJS.Timeout;
  private running = false;
  private get base() {
    return process.env.SUPABASE_URL?.replace(/\/$/, '') + '/storage/v1/object';
  }
  private get bucket() {
    return encodeURIComponent(process.env.SUPABASE_BUCKET || 'property-images');
  }
  url(path: string) {
    return this.base + '/public/' + this.bucket + '/' + path;
  }
  async send(method: string, path: string, bytes?: Buffer, mime?: string) {
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret || !process.env.SUPABASE_URL)
      throw new ServiceUnavailableException('Configure Supabase Storage');
    let response: Response;
    try {
      response = await fetch(
        this.base + '/' + this.bucket + (method === 'POST' ? '/' + path : ''),
        {
          method,
          headers: {
            apikey: secret,
            Authorization: 'Bearer ' + secret,
            'Content-Type': mime || 'application/json',
          },
          body: bytes
            ? new Uint8Array(bytes)
            : JSON.stringify({ prefixes: [path] }),
          signal: AbortSignal.timeout(15000),
        },
      );
    } catch {
      throw new BadGatewayException('Storage unavailable');
    }
    if (!response.ok) throw new BadGatewayException('Storage request failed');
  }
  onModuleInit() {
    this.timer = setInterval(() => void this.clean(), 30000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async clean() {
    if (
      this.running ||
      !process.env.SUPABASE_URL ||
      !process.env.SUPABASE_SERVICE_ROLE_KEY
    )
      return;
    this.running = true;
    try {
      for (const row of await this.db.rows(
        'SELECT storage_path FROM storage_deletions ORDER BY storage_path LIMIT 100',
      )) {
        await this.send('DELETE', row.storage_path);
        await this.db.rows(
          'DELETE FROM storage_deletions WHERE storage_path=$1',
          [row.storage_path],
        );
      }
    } catch {
      Logger.warn('Storage cleanup pending', 'ImageStorage');
    } finally {
      this.running = false;
    }
  }
}
