import crypto from 'node:crypto';
import type { UserProfile, UserRole } from '../src/shared/types.js';
import { SEED_USERS } from '../src/shared/seedData.js';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  return EPHEMERAL_SECRET;
}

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
  const boundedTtl = Math.min(Math.max(60, expiresInSeconds), 86400);
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + boundedTtl,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${encodedPayload}`)
    .digest();

  return `${header}.${encodedPayload}.${base64UrlEncode(signature)}`;
}

export function verifyJwt(token: string): TokenPayload | null {
  if (!token || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  try {
    const decodedHeader = JSON.parse(base64UrlDecode(header)) as { alg?: string; typ?: string };
    if (decodedHeader.alg !== 'HS256' || decodedHeader.typ !== 'JWT') {
      return null;
    }
  } catch {
    return null;
  }

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', getJwtSecret()).update(`${header}.${payload}`).digest(),
  );

  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(payload)) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof decoded.sub !== 'number' ||
      typeof decoded.exp !== 'number' ||
      typeof decoded.iat !== 'number' ||
      decoded.exp < now ||
      decoded.iat > now + 60
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function authenticateUser(usernameOrEmail: string): UserProfile | null {
  const normalized = usernameOrEmail.trim().toLowerCase().slice(0, 120);
  if (!normalized) return null;

  const matched = SEED_USERS.find(
    (u) => u.email.toLowerCase() === normalized || u.role === normalized,
  );
  if (matched) return matched;

  if (process.env.STRICT_AUTH === 'true') {
    return null;
  }

  // Least-privilege read-only role for unverified external identifiers
  return {
    id: 99,
    email: normalized,
    name: normalized.split('@')[0]?.slice(0, 40) || 'External Viewer',
    role: 'auditor',
    department: 'Read-Only Access',
  };
}
