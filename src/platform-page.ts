import { INestApplication } from '@nestjs/common';
import { join } from 'node:path';
import type { Response } from 'express';

export function setupPlatformPage(app: INestApplication) {
  for (const [route, file] of [
    ['/platform', 'platform.html'],
    ['/platform.js', 'platform.js'],
  ]) {
    app
      .getHttpAdapter()
      .get(route, (_req, res: Response) =>
        res
          .set('Cache-Control', 'no-store')
          .sendFile(join(__dirname, '..', 'public', file)),
      );
  }
}
