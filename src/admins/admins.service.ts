import {
  ConflictException,
  Injectable,
  OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { databasePool } from '../database';

export interface Admin {
  id: string;
  office_id: string | null;
  role: 'office' | 'platform';
  username: string;
}

interface StoredAdmin extends Admin {
  password_hash: string;
}

const deriveKey = promisify(scrypt);
const dummyHash = '0'.repeat(32) + ':' + '0'.repeat(128);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = (await deriveKey(password, salt, 64)) as Buffer;
  return salt + ':' + hash.toString('hex');
}

async function matches(password: string, stored: string) {
  const [salt, hex] = stored.split(':');
  if (!salt || !/^[0-9a-f]{128}$/.test(hex ?? '')) return false;
  const hash = (await deriveKey(password, salt, 64)) as Buffer;
  return timingSafeEqual(hash, Buffer.from(hex, 'hex'));
}

function credentialVersion(hash: string) {
  return createHash('sha256').update(hash).digest('hex');
}

function signingSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32)
    throw new Error('Configure JWT_SECRET with at least 32 bytes');
  return secret;
}

@Injectable()
export class AdminsService implements OnModuleDestroy {
  private readonly db = databasePool();

  constructor(private readonly jwt: JwtService) {}

  async onModuleDestroy() {
    await this.db.end();
  }

  async create(
    officeId: string,
    username: string,
    password: string,
  ): Promise<Admin> {
    try {
      const result = await this.db.query<Admin>(
        'INSERT INTO admins (office_id, username, password_hash) VALUES ($1, $2, $3) RETURNING id, office_id, username, role',
        [officeId, username, await hashPassword(password)],
      );
      return result.rows[0];
    } catch (error) {
      if (error.code === '23505')
        throw new ConflictException('Username already exists');
      if (error.code === '23503')
        throw new ConflictException('Office does not exist');
      throw error;
    }
  }

  async login(username: string, password: string) {
    const { rows } = await this.db.query<StoredAdmin>(
      'SELECT * FROM admins WHERE username = $1',
      [username],
    );
    const admin = rows[0];
    const valid = await matches(password, admin?.password_hash ?? dummyHash);
    if (!admin || !valid)
      throw new UnauthorizedException('Invalid credentials');
    const access_token = await this.jwt.signAsync(
      { sub: admin.id, ver: credentialVersion(admin.password_hash) },
      {
        secret: signingSecret(),
        algorithm: 'HS256',
        expiresIn: '1h',
        audience: 'al-faisal-admin',
      },
    );
    return { access_token };
  }

  async authenticate(header?: string): Promise<Admin> {
    const token = /^Bearer ([^ ]+)$/i.exec(header ?? '')?.[1];
    if (!token) throw new UnauthorizedException();
    const secret = signingSecret();
    let claims: { sub: string; ver: string };
    try {
      claims = await this.jwt.verifyAsync(token, {
        secret,
        algorithms: ['HS256'],
        audience: 'al-faisal-admin',
      });
    } catch {
      throw new UnauthorizedException();
    }
    const { rows } = await this.db.query<StoredAdmin>(
      'SELECT * FROM admins WHERE id = $1',
      [claims.sub],
    );
    const admin = rows[0];
    if (!admin || credentialVersion(admin.password_hash) !== claims.ver)
      throw new UnauthorizedException();
    return {
      id: admin.id,
      office_id: admin.office_id,
      username: admin.username,
      role: admin.role,
    };
  }

  async rename(id: string, username: string): Promise<Admin> {
    try {
      const { rows } = await this.db.query<Admin>(
        'UPDATE admins SET username = $2 WHERE id = $1 RETURNING id, office_id, username, role',
        [id, username],
      );
      if (!rows.length) throw new UnauthorizedException();
      return rows[0];
    } catch (error) {
      if (error.code === '23505')
        throw new ConflictException('Username already exists');
      throw error;
    }
  }

  async changePassword(id: string, current: string, next: string) {
    const { rows } = await this.db.query<StoredAdmin>(
      'SELECT password_hash FROM admins WHERE id = $1',
      [id],
    );
    const previous = rows[0]?.password_hash;
    if (!previous || !(await matches(current, previous)))
      throw new UnauthorizedException('Invalid current password');
    const changed = await this.db.query(
      'UPDATE admins SET password_hash = $1 WHERE id = $2 AND password_hash = $3',
      [await hashPassword(next), id, previous],
    );
    if (!changed.rowCount)
      throw new ConflictException('Credentials changed. Sign in again.');
  }
}
