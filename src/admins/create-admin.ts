import { NestFactory } from '@nestjs/core';
import { AdminsModule } from './admins.module';
import { AdminsService } from './admins.service';

async function main() {
  const [officeId, username] = process.argv.slice(2);
  const password = process.env.ADMIN_PASSWORD;
  if (!/^[1-9]\d{0,18}$/.test(officeId ?? '') || !username || /\s/.test(username) || username.length > 100 || !password || password.length < 12 || password.length > 256) {
    throw new Error('Usage: set ADMIN_PASSWORD (12-256 characters), then npm run admin:create -- <office-id> <username>');
  }
  const app = await NestFactory.createApplicationContext(AdminsModule, { logger: false });
  try {
    const admin = await app.get(AdminsService).create(officeId, username, password);
    console.log('Created admin ' + admin.id);
  } finally {
    await app.close();
  }
}

void main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
