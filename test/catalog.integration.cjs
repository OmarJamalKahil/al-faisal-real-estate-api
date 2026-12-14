// Run after npm run build with TEST_DATABASE_URL pointing to a test PostgreSQL database.
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const { readFileSync, writeFileSync } = require('node:fs');
const { seedOnce } = require('../dist/seed-once');
const { JwtService } = require('@nestjs/jwt');
const Ajv = require('ajv');
const { Client } = require('pg');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const { AdminsService } = require('../dist/admins/admins.service');
const { setupSwagger } = require('../dist/swagger');
async function run() {
  if (!process.env.TEST_DATABASE_URL)
    throw Error('Set TEST_DATABASE_URL to a test database');
  const url = new URL(process.env.TEST_DATABASE_URL);
  const schema = 'test_' + randomUUID().replaceAll('-', '');
  const client = new Client({ connectionString: url.href });
  await client.connect();
  await client.query('CREATE SCHEMA ' + schema);
  let app, storage;
  try {
    await client.query('SET search_path TO ' + schema);
    for (const file of ['001_admins', '002_catalog', '002_catalog'])
      await client.query(readFileSync('database/' + file + '.sql', 'utf8'));
    await client.query(`INSERT INTO offices(name,whatsapp_number) VALUES('Legacy','12345678');
      INSERT INTO admins(office_id,username,password_hash) VALUES(1,'legacy','existing-hash');
      INSERT INTO areas(name) VALUES('Legacy area');
      INSERT INTO properties(created_by,area_id,title,description,offer_type,property_type,area_sqm,price) VALUES(1,1,'Old listing','Test','sale','house',100,200)`);
    for (let i = 0; i < 2; i++)
      await client.query(readFileSync('database/003_platform.sql', 'utf8'));
    assert.deepEqual(
      (
        await client.query(
          'SELECT a.role,a.password_hash,p.office_id FROM admins a JOIN properties p ON p.created_by=a.id',
        )
      ).rows,
      [{ role: 'office', password_hash: 'existing-hash', office_id: '1' }],
    );
    await client.query('TRUNCATE offices,areas RESTART IDENTITY CASCADE');
    url.searchParams.set('options', '-c search_path=' + schema);
    process.env.DATABASE_URL = url.href;
    process.env.PLATFORM_ADMIN_PASSWORD = 'integration-seed-password';
    process.env.OFFICE_WHATSAPP = '+963900000000';
    process.env.PLATFORM_ADMIN_USERNAME = 'seed-owner';
    delete process.env.PLATFORM_ADMIN_PASSWORD;
    await assert.rejects(seedOnce(), /PLATFORM_ADMIN_PASSWORD/);
    assert.equal(
      (await client.query('SELECT * FROM seed_history')).rowCount,
      0,
    );
    process.env.PLATFORM_ADMIN_PASSWORD = 'integration-seed-password';
    await Promise.all([seedOnce(), seedOnce()]);
    const seeded = await client.query(
      'SELECT username,password_hash FROM admins',
    );
    assert.equal(seeded.rowCount, 1);
    assert.equal(seeded.rows[0].username, 'seed-owner');
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    const accounts = new AdminsService(new JwtService());
    try {
      assert.ok(
        (
          await accounts.login(
            'seed-owner',
            process.env.PLATFORM_ADMIN_PASSWORD,
          )
        ).access_token,
      );
    } finally {
      await accounts.onModuleDestroy();
    }
    assert.equal((await client.query('SELECT * FROM areas')).rowCount, 2);
    const savedHash = seeded.rows[0].password_hash;
    process.env.PLATFORM_ADMIN_PASSWORD = 'another-test-password';
    assert.equal(await seedOnce(), 'Initialization already complete');
    assert.equal(
      (await client.query('SELECT password_hash FROM admins')).rows[0]
        .password_hash,
      savedHash,
    );
    await client.query(
      'TRUNCATE offices,admins,areas,properties,property_daily_views,property_images,seed_history RESTART IDENTITY CASCADE',
    );
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'integration-only';
    const objects = new Set();
    storage = createServer(async (req, res) => {
      const parts = [];
      for await (const chunk of req) parts.push(chunk);
      const prefix = '/storage/v1/object/property-images';
      if (req.url.startsWith(prefix + '/') && req.method === 'POST')
        objects.add(req.url.slice(prefix.length + 1));
      else if (req.method === 'DELETE' && req.url === prefix)
        for (const path of JSON.parse(Buffer.concat(parts)).prefixes)
          objects.delete(path);
      else res.statusCode = 404;
      res.end('{}');
    });
    await new Promise((resolve) => storage.listen(0, '127.0.0.1', resolve));
    process.env.SUPABASE_URL = 'http://127.0.0.1:' + storage.address().port;
    process.env.SUPABASE_BUCKET = 'property-images';
    app = await NestFactory.create(AppModule, { logger: false });
    setupSwagger(app);
    require('../dist/platform-page').setupPlatformPage(app);
    await app.listen(0, '127.0.0.1');
    let base = await app.getUrl();
    const api = require('../dist/swagger').openapi(app);
    const captured = {};
    const ajv = new Ajv({ schemaId: 'auto' });
    let requests = 0;
    async function send(method, path, expected, body, token) {
      const headers = {};
      const requestBody = body;
      if (token) headers.Authorization = 'Bearer ' + token;
      if (body && !(body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(body);
      }
      const res = await fetch(base + path, { method, headers, body });
      const text = await res.text();
      assert.equal(res.status, expected, method + ' ' + path + ' ' + text);
      requests++;
      const result = res.headers
        .get('content-type')
        ?.includes('application/json')
        ? JSON.parse(text)
        : text;
      const template = path
        .split('?')[0]
        .replace(/\/images\/\d+$/, '/images/{imageId}')
        .replace(/\/(\d+)(?=\/|$)/g, '/{id}');
      const operation = api.paths[template]?.[method.toLowerCase()];
      if (operation) {
        const key = method + ' ' + template;
        const sample = (captured[key] ??= { responses: {} });
        if (expected < 400) {
          const schema = Object.values(
            operation.responses[expected]?.content || {},
          )[0]?.schema;
          if (schema)
            assert.ok(
              ajv.validate(schema, result),
              key + ' ' + ajv.errorsText(),
            );
          if (expected === 204) assert.equal(text, '');
          if (!sample.request) {
            sample.request = path;
            if (requestBody)
              sample.body =
                requestBody instanceof FormData
                  ? { file: 'image.png' }
                  : requestBody;
          }
        } else {
          assert.equal(result.statusCode, expected);
          assert.ok(
            typeof result.message === 'string' || Array.isArray(result.message),
          );
          (sample.failures ??= {})[expected] ??= {
            path,
            body:
              requestBody instanceof FormData
                ? { file: 'image.png' }
                : requestBody,
          };
        }
        sample.responses[expected] ??=
          key === 'POST /admins/login' && expected === 200
            ? { access_token: '<JWT returned by login>' }
            : key === 'POST /offices' && expected === 201
              ? { ...result, password: '<generated office password>' }
              : result;
      }
      return result;
    }
    assert.match(await send('GET', '/platform', 200), /id="provision"/);
    assert.match(await send('GET', '/platform.js', 200), /\/offices/);
    await seedOnce();
    const platform = (
      await send('POST', '/admins/login', 200, {
        username: 'seed-owner',
        password: process.env.PLATFORM_ADMIN_PASSWORD,
      })
    ).access_token;
    assert.equal(
      (await send('GET', '/admins/me', 200, undefined, platform)).role,
      'platform',
    );
    await client.query('DELETE FROM areas'); // Fixture creates its own named area below.
    const a = await send(
      'POST',
      '/offices',
      201,
      { name: 'A', whatsapp_number: '+963900000001' },
      platform,
    );
    const b = await send(
      'POST',
      '/offices',
      201,
      { name: 'B', whatsapp_number: '+963900000002' },
      platform,
    );
    await send(
      'POST',
      '/offices',
      409,
      { name: 'duplicate', whatsapp_number: a.username },
      platform,
    );
    await send(
      'POST',
      '/offices',
      400,
      { name: 'Bad', whatsapp_number: 'x' },
      platform,
    );
    await send('POST', '/admins/login', 200, {
      username: a.username,
      password: a.password,
    });
    await send('POST', '/admins/login', 200, {
      username: b.username,
      password: b.password,
    });
    for (const [office, user] of [
      ['1', 'owner'],
      ['2', 'other'],
    ])
      await app.get(AdminsService).create(office, user, 'test-password-123');
    const token = (
      await send('POST', '/admins/login', 200, {
        username: 'owner',
        password: 'test-password-123',
      })
    ).access_token;
    const other = (
      await send('POST', '/admins/login', 200, {
        username: 'other',
        password: 'test-password-123',
      })
    ).access_token;
    assert.equal((await send('GET', '/offices', 200)).length, 2);
    await send(
      'POST',
      '/offices',
      403,
      { name: 'forbidden', whatsapp_number: '123456789' },
      token,
    );
    await send('PATCH', '/offices/me', 403, { address: 'test' }, platform);
    await send('POST', '/areas', 403, { name: 'forbidden' }, token);
    await send('POST', '/properties', 403, {}, platform);
    await send('GET', '/', 200);
    await send('GET', '/admins/me', 200, undefined, token);
    await send('PATCH', '/admins/me', 200, { username: 'owner1' }, token);
    await send('PATCH', '/admins/me', 409, { username: 'other' }, token);
    await send('PATCH', '/admins/me', 400, { username: ' ' }, token);
    await send('POST', '/admins/login', 401, {
      username: 'owner1',
      password: 'incorrect',
    });
    await send('POST', '/admins/login', 400, { username: 'owner1' });
    await send(
      'PATCH',
      '/admins/me/password',
      400,
      { currentPassword: 'a', newPassword: 'b' },
      token,
    );
    await send(
      'PATCH',
      '/admins/me/password',
      401,
      { currentPassword: 'incorrect', newPassword: 'another-password' },
      token,
    );
    await send('GET', '/offices/abc', 400);
    await send('GET', '/offices/999', 404);
    await send('PATCH', '/offices/me', 400, { whatsapp_number: 'abc' }, token);
    await send('PATCH', '/offices/me', 200, { address: 'Damascus' }, token);
    assert.equal((await send('GET', '/offices/1', 200)).address, 'Damascus');
    await send('POST', '/areas', 401, { name: 'Centre' });
    const area = (
      await send('POST', '/areas', 201, { name: 'Centre' }, platform)
    ).id;
    await send('PATCH', '/areas/' + area, 200, { name: 'Central' }, platform);
    await send('POST', '/areas', 409, { name: 'Central' }, platform);
    await send('POST', '/areas', 400, { name: '' }, platform);
    await send('PATCH', '/areas/999', 404, { name: 'Unused' }, platform);
    await client.query("INSERT INTO areas(name) VALUES ('Other region')");
    await send(
      'PATCH',
      '/areas/' + area,
      409,
      { name: 'Other region' },
      platform,
    );
    await send('PATCH', '/areas/' + area, 400, {}, platform);
    await send('DELETE', '/areas/abc', 400, undefined, platform);
    await send('DELETE', '/areas/999', 404, undefined, platform);
    await send('GET', '/properties?limit=0', 400);
    assert.equal((await send('GET', '/areas', 200))[0].name, 'Central');
    const listing = {
      title: 'Garden home',
      description: 'Sunny',
      area_id: area,
      price: 200,
      area_sqm: 75,
      offer_type: 'sale',
      property_type: 'house',
    };
    await send(
      'POST',
      '/properties',
      400,
      { ...listing, created_by: '2' },
      token,
    );
    await send('POST', '/properties', 400, { ...listing, latitude: 34 }, token);
    const id = (await send('POST', '/properties', 201, listing, token)).id;
    const path = '/properties/' + id;
    const secondListing = await send(
      'POST',
      '/properties',
      201,
      { ...listing, title: 'Office B listing' },
      other,
    );
    assert.deepEqual(
      (
        await send('GET', '/properties/mine?office_id=2', 200, undefined, token)
      ).map((p) => p.id),
      [id],
    );
    assert.deepEqual(
      (await send('GET', '/properties/mine', 200, undefined, other)).map(
        (p) => p.id,
      ),
      [secondListing.id],
    );
    await send('GET', '/properties/mine', 403, undefined, platform);
    await send(
      'POST',
      '/properties',
      400,
      { ...listing, office_id: '2' },
      token,
    );
    await send('DELETE', path, 404, undefined, other);
    await send(
      'DELETE',
      '/properties/' + secondListing.id,
      204,
      undefined,
      other,
    );
    await send(
      'POST',
      '/properties',
      409,
      { ...listing, area_id: '999' },
      token,
    );
    await send('GET', '/properties/abc', 400);
    await send('PATCH', path, 400, {}, token);
    await send('PATCH', path, 409, { area_id: '999' }, token);
    await send(
      'GET',
      path + '/views?from=2026-03-10&to=2026-03-01',
      400,
      undefined,
      token,
    );
    await send('GET', '/properties/999/images', 404);
    await send('GET', '/properties/abc/images', 400);
    assert.equal(
      (
        await send(
          'GET',
          '/properties?q=garden&min_price=100&max_price=201&area_id=' + area,
          200,
        )
      ).length,
      1,
    );
    assert.equal(
      (await send('GET', '/properties?max_price=100', 200)).length,
      0,
    );
    await send('PATCH', path, 404, { status: 'reserved' }, other);
    await send('PATCH', path, 200, { status: 'reserved' }, token);
    await Promise.all(Array.from({ length: 5 }, () => send('GET', path, 200)));
    assert.equal(
      (await send('GET', path + '/views', 200, undefined, token)).total,
      '5',
    );
    await send('GET', path + '/views', 404, undefined, other);
    await send('DELETE', '/areas/' + area, 409, undefined, platform);
    const form = new FormData();
    form.set(
      'file',
      new Blob(
        [
          Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
            'base64',
          ),
        ],
        { type: 'image/png' },
      ),
      'image.png',
    );
    const image = await send('POST', path + '/images', 201, form, token);
    await send('POST', path + '/images', 400, undefined, token);
    await send('POST', '/properties/999/images', 404, form, token);
    const oversized = new FormData();
    oversized.set(
      'file',
      new Blob([Buffer.alloc(8 * 1024 * 1024 + 1)]),
      'big.png',
    );
    await send('POST', path + '/images', 413, oversized, token);
    const endpoint = process.env.SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    await send('POST', path + '/images', 503, form, token);
    process.env.SUPABASE_URL = endpoint + '/missing';
    await send('POST', path + '/images', 502, form, token);
    process.env.SUPABASE_URL = endpoint;
    await send('PATCH', path + '/images/999', 404, { sort_order: 2 }, token);
    await send('PATCH', path + '/images/' + image.id, 400, {}, token);
    await send('DELETE', path + '/images/999', 404, undefined, token);
    await send('DELETE', path + '/images/abc', 400, undefined, token);
    const second = await send('POST', path + '/images', 201, form, token);
    await send(
      'PATCH',
      path + '/images/' + second.id,
      409,
      { sort_order: image.sort_order },
      token,
    );
    await send('DELETE', path + '/images/' + second.id, 204, undefined, token);
    assert.ok(objects.has(image.storage_path));
    await send('POST', path + '/images', 404, form, other);
    await send(
      'PATCH',
      path + '/images/' + image.id,
      404,
      { sort_order: 4 },
      other,
    );
    await send('DELETE', path + '/images/' + image.id, 404, undefined, other);
    await send(
      'PATCH',
      path + '/images/' + image.id,
      200,
      { sort_order: 2 },
      token,
    );
    assert.equal((await send('GET', path + '/images', 200))[0].sort_order, 2);
    await send('DELETE', path + '/images/' + image.id, 204, undefined, token);
    assert.equal(objects.size, 0);
    await send('POST', path + '/images', 201, form, token);
    await send('DELETE', path, 204, undefined, token);
    await send('DELETE', path, 404, undefined, token);
    await send('DELETE', '/properties/abc', 400, undefined, token);
    assert.equal(
      (await client.query('SELECT * FROM storage_deletions')).rowCount,
      1,
    );
    await send('GET', path, 404);
    await send('DELETE', '/areas/' + area, 204, undefined, platform);
    assert.equal(
      (await client.query('SELECT * FROM property_daily_views')).rowCount,
      0,
    );
    await send(
      'PATCH',
      '/admins/me/password',
      204,
      {
        currentPassword: 'test-password-123',
        newPassword: 'changed-password-123',
      },
      token,
    );
    await send('GET', '/admins/me', 401, undefined, token);
    for (const [pattern, methods] of Object.entries(api.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        if (op.security.length)
          await send(
            method.toUpperCase(),
            pattern.replace(/\{\w+\}/g, '1'),
            401,
          );
      }
    }
    // Verify the exact failure mode of an explicitly configured nonexistent DB role.
    const priorBase = base;
    const wrong = new URL(url.href);
    wrong.username = 'missing_' + randomUUID().replaceAll('-', '');
    process.env.DATABASE_URL = wrong.href;
    const offline = await NestFactory.create(AppModule, { logger: false });
    try {
      await offline.listen(0, '127.0.0.1');
      base = await offline.getUrl();
      for (const path of [
        '/offices',
        '/areas',
        '/properties',
        '/properties/1',
        '/offices/1',
        '/properties/1/images',
      ])
        await send('GET', path, 503);
      await send('POST', '/admins/login', 503, {
        username: 'owner',
        password: 'test-password-123',
      });
      for (const [pattern, methods] of Object.entries(api.paths))
        for (const [method, op] of Object.entries(methods))
          if (op.security.length)
            await send(
              method.toUpperCase(),
              pattern.replace(/\{\w+\}/g, '1'),
              503,
              undefined,
              other,
            );
    } finally {
      await offline.close();
      base = priorBase;
      process.env.DATABASE_URL = url.href;
    }
    for (const [pattern, methods] of Object.entries(api.paths)) {
      for (const method of Object.keys(methods)) {
        const key = method.toUpperCase() + ' ' + pattern;
        assert.ok(captured[key]?.request, key + ' missing success example');
        if (pattern !== '/')
          assert.ok(
            Object.keys(captured[key].responses).some((c) => Number(c) >= 400),
            key + ' missing error example',
          );
      }
    }
    if (process.env.UPDATE_API_EXAMPLES === '1')
      writeFileSync(
        'src/swagger-examples.json',
        JSON.stringify(captured, null, 2) + '\n',
      );
    else
      assert.deepEqual(
        await send('GET', '/swagger.json', 200),
        JSON.parse(readFileSync('docs/swagger.json', 'utf8')),
      );
    await send('GET', '/swagger', 200);
    await send('GET', '/swagger/swagger-ui.css', 200);
    console.log(requests + ' HTTP checks passed');
  } finally {
    if (app) await app.close();
    if (storage) await new Promise((resolve) => storage.close(resolve));
    await client.query('DROP SCHEMA ' + schema + ' CASCADE');
    await client.end();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
