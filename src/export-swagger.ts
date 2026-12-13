import { NestFactory } from '@nestjs/core';
import { writeFile } from 'node:fs/promises';
import { AppModule } from './app.module';
import { openapi } from './swagger';
async function run() {
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    await writeFile(
      'docs/swagger.json',
      JSON.stringify(openapi(app), null, 2) + '\n',
    );
  } finally {
    await app.close();
  }
}
void run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
