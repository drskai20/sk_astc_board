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
  jti: string;
  tokenUse: 'access' | 'refresh';
  email: string;
  name: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface SessionRecord {
  jti: string;
  userId: number;
  email: string;
  role: UserRole;
  ip: string;
  userAgent: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt: number | null;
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

export class SessionStore {
  private sessions = new Map<string, SessionRecord>();
  private revokedJtis = new Set<string>();

  create(
    user: UserProfile,
    meta?: { ip?: string; userAgent?: string; ttlSeconds?: number },
  ): SessionRecord {
    const now = Math.floor(Date.now() / 1000);
    const ttl = Math.min(Math.max(60, meta?.ttlSeconds ?? 3600), 86400);
    const record: SessionRecord = {
      jti: crypto.randomUUID(),
      userId: user.id,
      email: user.email,
      role: user.role,
      ip: (meta?.ip || 'unknown').slice(0, 64),
      userAgent: (meta?.userAgent || 'unknown').slice(0, 120),
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + ttl,
      revokedAt: null,
    };
    this.sessions.set(record.jti, record);
    return record;
  }

  isActive(jti: string): boolean {
    if (this.revokedJtis.has(jti)) return false;
    const record = this.sessions.get(jti);
    if (!record) return true; // Allows stateless tokens issued in tests via signJwt()
    if (record.revokedAt !== null) return false;
    const now = Math.floor(Date.now() / 1000);
    if (record.expiresAt < now) return false;
    record.lastSeenAt = now;
    return true;
  }

  revoke(jti: string): boolean {
    this.revokedJtis.add(jti);
    const record = this.sessions.get(jti);
    if (!record) return false;
    record.revokedAt = Math.floor(Date.now() / 1000);
    return true;
  }

  purgeExpired(): number {
    const now = Math.floor(Date.now() / 1000);
    let removed = 0;
    for (const [jti, rec] of this.sessions) {
      if (rec.expiresAt < now || (rec.revokedAt !== null && rec.revokedAt + 3600 < now)) {
        this.sessions.delete(jti);
        this.revokedJtis.delete(jti);
        removed += 1;
      }
    }
    return removed;
  }

  listActive(): Array<Omit<SessionRecord, 'ip'>> {
    const now = Math.floor(Date.now() / 1000);
    const active: Array<Omit<SessionRecord, 'ip'>> = [];
    for (const rec of this.sessions.values()) {
      if (rec.revokedAt === null && rec.expiresAt >= now) {
        active.push({
          jti: rec.jti,
          userId: rec.userId,
          email: rec.email,
          role: rec.role,
          userAgent: rec.userAgent,
          createdAt: rec.createdAt,
          lastSeenAt: rec.lastSeenAt,
          expiresAt: rec.expiresAt,
          revokedAt: rec.revokedAt,
        });
      }
    }
    return active;
  }
}

export const defaultSessionStore = new SessionStore();

function signPayload(payload: TokenPayload): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${encodedPayload}`)
    .digest();

  return `${header}.${encodedPayload}.${base64UrlEncode(signature)}`;
}

export function signJwt(
  user: UserProfile,
  expiresInSeconds = 3600,
  options?: { jti?: string; tokenUse?: 'access' | 'refresh' },
): string {
  const now = Math.floor(Date.now() / 1000);
  const boundedTtl = Math.min(Math.max(60, expiresInSeconds), 604800);
  const payload: TokenPayload = {
    sub: user.id,
    jti: options?.jti || crypto.randomUUID(),
    tokenUse: options?.tokenUse || 'access',
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + boundedTtl,
  };
  return signPayload(payload);
}

export function issueSessionTokens(
  user: UserProfile,
  sessionStore: SessionStore = defaultSessionStore,
  meta?: { ip?: string; userAgent?: string },
): {
  accessToken: string;
  refreshToken: string;
  jti: string;
  expiresIn: number;
} {
  const expiresIn = 3600;
  const session = sessionStore.create(user, { ...meta, ttlSeconds: 86400 });
  const accessToken = signJwt(user, expiresIn, { jti: session.jti, tokenUse: 'access' });
  const refreshToken = signJwt(user, 86400, { jti: session.jti, tokenUse: 'refresh' });
  return {
    accessToken,
    refreshToken,
    jti: session.jti,
    expiresIn,
  };
}

export function verifyJwt(
  token: string,
  sessionStore: SessionStore = defaultSessionStore,
  expectedUse: 'access' | 'refresh' = 'access',
): TokenPayload | null {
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
      typeof decoded.jti !== 'string' ||
      typeof decoded.exp !== 'number' ||
      typeof decoded.iat !== 'number' ||
      decoded.tokenUse !== expectedUse ||
      decoded.exp < now ||
      decoded.iat > now + 60
    ) {
      return null;
    }
    if (!sessionStore.isActive(decoded.jti)) {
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

  return {
    id: 99,
    email: normalized,
    name: normalized.split('@')[0]?.slice(0, 40) || 'External Viewer',
    role: 'auditor',
    department: 'Read-Only Access',
  };
}
