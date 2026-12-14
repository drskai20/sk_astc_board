import crypto from 'node:crypto';
import type { UserProfile, UserRole } from '../src/shared/types.js';
import { SEED_USERS } from '../src/shared/seedData.js';

const JWT_SECRET = process.env.JWT_SECRET || 'sk-astc-open-source-dev-secret-change-in-prod';

export interface TokenPayload {
  sub: number;
  email: string;
  name: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const normalized = input.replaceAll('-', '+').replaceAll('_', '/') + pad;
  return Buffer.from(normalized, 'base64').toString('utf8');
}

export function signJwt(user: UserProfile, expiresInSeconds = 3600): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + expiresInSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${encodedPayload}`)
    .digest();

  return `${header}.${encodedPayload}.${base64UrlEncode(signature)}`;
}

export function verifyJwt(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest(),
  );

  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(payload)) as TokenPayload;
    if (decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function authenticateUser(usernameOrEmail: string): UserProfile {
  const normalized = usernameOrEmail.trim().toLowerCase();
  const matched = SEED_USERS.find(
    (u) => u.email.toLowerCase() === normalized || u.role === normalized,
  );
  if (matched) return matched;

  return {
    id: 99,
    email: normalized || 'operator@sk-astc.io',
    name: normalized.split('@')[0] || 'Store Operator',
    role: 'manager',
    department: 'Store Operations',
  };
}
