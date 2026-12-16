import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import {
  authenticateUser,
  defaultSessionStore,
  issueSessionTokens,
  SessionStore,
  verifyJwt,
} from './auth.js';
import { ResponseCache } from './cache.js';
import type { JobStatus } from './jobs.js';
import { logEvent, MetricsCollector } from './logger.js';
import { getMigrationStatus } from './migrator.js';
import { createRateLimiter, type RateLimiterHandle } from './rateLimit.js';
import { MonitoringStore } from './store.js';
import {
  parsePositiveInt,
  sanitizeText,
  validateDeviceCreatePayload,
  validateScenario,
  validateThresholdsPayload,
  validateWorkOrderCreatePayload,
  validateWorkOrderStatusPayload,
} from './validation.js';
import type { UserProfile, UserRole } from '../src/shared/types.js';

interface AuthenticatedRequest extends Request {
  actor?: UserProfile;
  sessionJti?: string;
  requestId?: string;
}

export interface AppDependencies {
  sessionStore?: SessionStore;
  metrics?: MetricsCollector;
  cache?: ResponseCache;
  getJobsStatus?: () => JobStatus[];
  rateLimiters?: RateLimiterHandle[];
}

function parseCookieToken(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

function extractActor(
  req: Request,
  sessionStore: SessionStore,
): { actor: UserProfile; jti: string } | null {
  const auth = req.headers.authorization;
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
  const cookieToken = parseCookieToken(req.headers.cookie, 'sk_astc_session');
  const token = bearer || cookieToken;
  if (!token) return null;

  const payload = verifyJwt(token, sessionStore, 'access');
  if (!payload) return null;

  return {
    jti: payload.jti,
    actor: {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      department: 'Authenticated Session',
    },
  };
}

export function createApp(
  store: MonitoringStore,
  deps?: AppDependencies,
): express.Express {
  const app = express();
  const sessionStore = deps?.sessionStore ?? defaultSessionStore;
  const metrics = deps?.metrics ?? new MetricsCollector();
  const cache = deps?.cache ?? new ResponseCache();

  // Invalidate read cache automatically on any store mutation or telemetry tick
  store.subscribe(() => {
    cache.invalidateAll();
  });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = process.env.ALLOWED_ORIGIN
    ? process.env.ALLOWED_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : [];

  // Request ID, structured logging & latency metrics
  app.use((req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const incomingId = sanitizeText(req.headers['x-request-id'], 64);
    const requestId = incomingId || crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const start = performance.now();
    res.on('finish', () => {
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      metrics.recordRequest(res.statusCode, durationMs);
      logEvent(res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info', 'http_request', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs,
        actorRole: req.actor?.role ?? 'anonymous',
      });
    });

    next();
  });

  app.use(compression());
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-site' },
      dnsPrefetchControl: { allow: false },
      permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: allowedOrigins.length > 0,
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    }),
  );

  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));

  const readLimiter = createRateLimiter(60_000, 240);
  const mutationLimiter = createRateLimiter(60_000, 60);
  const authLimiter = createRateLimiter(60_000, 25);
  if (deps?.rateLimiters) {
    deps.rateLimiters.push(readLimiter, mutationLimiter, authLimiter);
  }

  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      readLimiter.middleware(req, res, next);
    } else {
      mutationLimiter.middleware(req, res, next);
    }
  });

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const auth = extractActor(req, sessionStore);
    if (!auth) {
      res.status(401).json({
        error: 'Authentication required (Bearer JWT or active session cookie missing/revoked)',
        code: 'UNAUTHORIZED',
      });
      return;
    }
    req.actor = auth.actor;
    req.sessionJti = auth.jti;
    next();
  };

  const requireRole = (allowed: UserRole[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.actor || !allowed.includes(req.actor.role)) {
        res.status(403).json({
          error: 'Insufficient role permissions for this operation',
          code: 'FORBIDDEN',
        });
        return;
      }
      next();
    };
  };

  const sendCachedJson = (
    req: Request,
    res: Response,
    ttlMs: number,
    compute: () => unknown,
  ): void => {
    const key = req.originalUrl;
    const cached = cache.get(key);
    let bodyJson: string;
    let etag: string;

    if (cached) {
      metrics.recordCache(true);
      bodyJson = cached.bodyJson;
      etag = cached.etag;
      res.setHeader('X-Cache', 'HIT');
    } else {
      metrics.recordCache(false);
      const stored = cache.set(key, compute(), ttlMs);
      bodyJson = stored.bodyJson;
      etag = stored.etag;
      res.setHeader('X-Cache', 'MISS');
    }

    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, max-age=4');

    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    res.type('application/json').send(bodyJson);
  };

  // Health & operational observability
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    const snap = store.getSnapshot();
    const migrations = getMigrationStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'healthy',
      service: 'sk-astc-board',
      version: '1.0.0',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      migrations: {
        appliedCount: migrations.applied.length,
        pendingCount: migrations.pending.length,
      },
      backgroundJobs: deps?.getJobsStatus ? deps.getJobsStatus() : [],
      metrics: snap.metrics,
    });
  });

  app.get(
    '/api/v1/metrics',
    requireAuth,
    requireRole(['admin', 'manager', 'auditor']),
    (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        timestamp: new Date().toISOString(),
        runtime: metrics.snapshot(),
        sessionsActive: sessionStore.listActive().length,
        jobs: deps?.getJobsStatus ? deps.getJobsStatus() : [],
      });
    },
  );

  // Auth & stateful session lifecycle
  app.post('/api/v1/auth/login', authLimiter.middleware, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const username = sanitizeText(req.body?.username || req.body?.email || '', 120);
    if (!username) {
      res.status(400).json({ error: 'username or email is required', code: 'VALIDATION_ERROR' });
      return;
    }
    const user = authenticateUser(username);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials', code: 'UNAUTHORIZED' });
      return;
    }
    const tokens = issueSessionTokens(user, sessionStore, {
      ip: req.ip,
      userAgent: sanitizeText(req.headers['user-agent'], 120),
    });

    res.cookie('sk_astc_session', tokens.accessToken, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: tokens.expiresIn * 1000,
      path: '/',
    });

    res.json({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      token_type: 'Bearer',
      expires_in: tokens.expiresIn,
      session_id: tokens.jti,
      user,
    });
  });

  app.post('/api/v1/auth/refresh', authLimiter.middleware, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const refreshToken = sanitizeText(req.body?.refresh_token, 4096);
    if (!refreshToken) {
      res.status(400).json({ error: 'refresh_token is required', code: 'VALIDATION_ERROR' });
      return;
    }
    const payload = verifyJwt(refreshToken, sessionStore, 'refresh');
    if (!payload) {
      res.status(401).json({ error: 'Invalid or revoked refresh token', code: 'UNAUTHORIZED' });
      return;
    }

    // Rotate session: revoke previous JTI and issue fresh access + refresh pair
    sessionStore.revoke(payload.jti);
    const user: UserProfile = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      department: 'Refreshed Session',
    };
    const nextTokens = issueSessionTokens(user, sessionStore, {
      ip: req.ip,
      userAgent: sanitizeText(req.headers['user-agent'], 120),
    });

    res.cookie('sk_astc_session', nextTokens.accessToken, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: nextTokens.expiresIn * 1000,
      path: '/',
    });

    res.json({
      access_token: nextTokens.accessToken,
      refresh_token: nextTokens.refreshToken,
      token_type: 'Bearer',
      expires_in: nextTokens.expiresIn,
      session_id: nextTokens.jti,
      user,
    });
  });

  app.post('/api/v1/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.sessionJti) {
      sessionStore.revoke(req.sessionJti);
    }
    res.clearCookie('sk_astc_session', { path: '/' });
    res.json({ status: 'logged_out', revokedSessionId: req.sessionJti });
  });

  app.get('/api/v1/auth/user', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ user: req.actor, sessionId: req.sessionJti });
  });

  app.get(
    '/api/v1/auth/sessions',
    requireAuth,
    requireRole(['admin']),
    (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const active = sessionStore.listActive();
      res.json({ count: active.length, data: active });
    },
  );

  // Cached Read-Only Dashboard & Fleet endpoints
  app.get('/api/v1/dashboard', (req: Request, res: Response) => {
    sendCachedJson(req, res, 4000, () => store.getSnapshot());
  });

  app.get('/api/v1/stores', (req: Request, res: Response) => {
    sendCachedJson(req, res, 10000, () => {
      const stores = store.getStores();
      return { count: stores.length, data: stores };
    });
  });

  app.get('/api/v1/stores/:id', (req: Request, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid store ID', code: 'VALIDATION_ERROR' });
      return;
    }
    const found = store.getStoreById(id);
    if (!found) {
      res.status(404).json({ error: 'Store not found', code: 'NOT_FOUND' });
      return;
    }
    sendCachedJson(req, res, 4000, () => ({
      ...found,
      devices: store.getDevices({ storeId: id }),
      alarms: store.getAlarms({ storeId: id }),
      workOrders: store.getWorkOrders({ storeId: id }),
    }));
  });

  // Devices
  app.get('/api/v1/devices', (req: Request, res: Response) => {
    sendCachedJson(req, res, 4000, () => {
      const storeId = req.query.storeId
        ? parsePositiveInt(String(req.query.storeId)) ?? undefined
        : undefined;
      const type = req.query.type ? sanitizeText(req.query.type, 32) : undefined;
      const status = req.query.status ? sanitizeText(req.query.status, 32) : undefined;
      const devices = store.getDevices({ storeId, type, status });
      return { count: devices.length, data: devices };
    });
  });

  app.post(
    '/api/v1/devices',
    requireAuth,
    requireRole(['admin', 'manager']),
    (req: AuthenticatedRequest, res: Response) => {
      const validated = validateDeviceCreatePayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error, field: validated.field, code: 'VALIDATION_ERROR' });
        return;
      }
      const created = store.registerDevice(validated.data, req.actor!);
      res.status(201).json(created);
    },
  );

  app.get('/api/v1/devices/:id', (req: Request, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid device ID', code: 'VALIDATION_ERROR' });
      return;
    }
    const device = store.getDeviceById(id);
    if (!device) {
      res.status(404).json({ error: 'Device not found', code: 'NOT_FOUND' });
      return;
    }
    res.json(device);
  });

  app.get('/api/v1/devices/:id/status', (req: Request, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid device ID', code: 'VALIDATION_ERROR' });
      return;
    }
    const device = store.getDeviceById(id);
    if (!device) {
      res.status(404).json({ error: 'Device not found', code: 'NOT_FOUND' });
      return;
    }
    res.json({
      status: {
        temperature: device.temperature,
        humidity: device.humidity,
        status: device.status,
        doorOpen: device.doorOpen,
        timestamp: device.lastStatusUpdate,
      },
    });
  });

  app.patch(
    '/api/v1/devices/:id/thresholds',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid device ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const existing = store.getDeviceById(id);
      if (!existing) {
        res.status(404).json({ error: 'Device not found', code: 'NOT_FOUND' });
        return;
      }

      const validated = validateThresholdsPayload(req.body, existing.thresholds);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error, field: validated.field, code: 'VALIDATION_ERROR' });
        return;
      }

      const updated = store.updateDeviceThresholds(id, validated.data, req.actor!);
      res.json(updated);
    },
  );

  app.post(
    '/api/v1/devices/:id/simulate',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid device ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const scenarioCheck = validateScenario(req.body?.scenario);
      if (!scenarioCheck.ok) {
        res.status(400).json({ error: scenarioCheck.error, code: 'VALIDATION_ERROR' });
        return;
      }
      const result = store.simulateExcursion(id, scenarioCheck.data, req.actor!);
      if (!result) {
        res.status(404).json({ error: 'Device not found', code: 'NOT_FOUND' });
        return;
      }
      res.json(result);
    },
  );

  // Temperature monitoring
  app.get('/api/v1/monitoring/temp/:deviceId/history', (req: Request, res: Response) => {
    const deviceId = parsePositiveInt(req.params.deviceId);
    if (!deviceId) {
      res.status(400).json({ error: 'Invalid device ID', code: 'VALIDATION_ERROR' });
      return;
    }
    sendCachedJson(req, res, 4000, () => store.getTemperatureHistory(deviceId));
  });

  app.get('/api/v1/monitoring/temp/current/:deviceId', (req: Request, res: Response) => {
    const deviceId = parsePositiveInt(req.params.deviceId);
    if (!deviceId) {
      res.status(400).json({ error: 'Invalid device ID', code: 'VALIDATION_ERROR' });
      return;
    }
    const device = store.getDeviceById(deviceId);
    if (!device) {
      res.status(404).json({ error: 'Device not found', code: 'NOT_FOUND' });
      return;
    }
    res.json({
      deviceId: device.id,
      temperature: device.temperature,
      humidity: device.humidity,
      timestamp: device.lastStatusUpdate,
    });
  });

  // Alarms
  app.get('/api/v1/alarms', (req: Request, res: Response) => {
    const storeId = req.query.storeId
      ? parsePositiveInt(String(req.query.storeId)) ?? undefined
      : undefined;
    const unresolvedOnly = req.query.unresolved === 'true';
    const alarms = store.getAlarms({ storeId, unresolvedOnly });
    res.json({ count: alarms.length, data: alarms });
  });

  app.post(
    '/api/v1/alarms/:id/acknowledge',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid alarm ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const alarm = store.acknowledgeAlarm(id, req.actor!);
      if (!alarm) {
        res.status(404).json({ error: 'Alarm not found', code: 'NOT_FOUND' });
        return;
      }
      res.json(alarm);
    },
  );

  app.post(
    '/api/v1/alarms/:id/resolve',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid alarm ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const note = sanitizeText(req.body?.resolutionNote, 240) || 'Resolved by operations engineer';
      const alarm = store.resolveAlarm(id, note, req.actor!);
      if (!alarm) {
        res.status(404).json({ error: 'Alarm not found', code: 'NOT_FOUND' });
        return;
      }
      res.json(alarm);
    },
  );

  app.post(
    '/api/v1/alarms/:id/escalate',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid alarm ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const result = store.escalateAlarm(id, req.actor!);
      if (!result) {
        res.status(404).json({ error: 'Alarm not found', code: 'NOT_FOUND' });
        return;
      }
      res.json(result);
    },
  );

  // Work orders
  app.get('/api/v1/work-orders', (req: Request, res: Response) => {
    const status = req.query.status ? sanitizeText(req.query.status, 32) : undefined;
    const storeId = req.query.storeId
      ? parsePositiveInt(String(req.query.storeId)) ?? undefined
      : undefined;
    const data = store.getWorkOrders({ status, storeId });
    res.json({ count: data.length, data });
  });

  app.post(
    '/api/v1/work-orders/automate',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const validated = validateWorkOrderCreatePayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error, field: validated.field, code: 'VALIDATION_ERROR' });
        return;
      }
      const created = store.createWorkOrder(
        { ...validated.data, autoGenerated: true },
        req.actor!,
      );
      res.status(201).json(created);
    },
  );

  app.post(
    '/api/v1/work-orders/:id/assign',
    requireAuth,
    requireRole(['admin', 'manager']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid work order ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const assignedTo = req.body?.assignedTo ? sanitizeText(req.body.assignedTo, 80) : undefined;
      const updated = store.assignWorkOrder(id, assignedTo, req.actor!);
      if (!updated) {
        res.status(404).json({ error: 'Work order not found', code: 'NOT_FOUND' });
        return;
      }
      res.json(updated);
    },
  );

  app.patch(
    '/api/v1/work-orders/:id/status',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid work order ID', code: 'VALIDATION_ERROR' });
        return;
      }
      const validated = validateWorkOrderStatusPayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error, code: 'VALIDATION_ERROR' });
        return;
      }
      const updated = store.updateWorkOrderStatus(
        id,
        validated.data.status,
        validated.data.resolutionNote,
        req.actor!,
      );
      if (!updated) {
        res.status(404).json({ error: 'Work order not found', code: 'NOT_FOUND' });
        return;
      }
      res.json(updated);
    },
  );

  // Audit logs require authentication
  app.get(
    '/api/v1/audit-logs',
    requireAuth,
    requireRole(['admin', 'manager', 'auditor']),
    (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const logs = store.getAuditLogs();
      res.json({ count: logs.length, data: logs });
    },
  );

  // Server-Sent Events stream with connection cap
  let activeSseClients = 0;
  const MAX_SSE_CLIENTS = 100;

  app.get('/api/v1/stream', (req: Request, res: Response) => {
    if (activeSseClients >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'Telemetry stream capacity reached', code: 'CAPACITY_REACHED' });
      return;
    }

    activeSseClients += 1;
    metrics.setSseClients(activeSseClients);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'snapshot.init', payload: store.getSnapshot() })}\n\n`);

    const unsubscribe = store.subscribe((event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    req.on('close', () => {
      activeSseClients = Math.max(0, activeSseClients - 1);
      metrics.setSseClients(activeSseClients);
      unsubscribe();
      res.end();
    });
  });

  // Serve built unified web/PWA frontend in production with asset caching
  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(
      '/assets',
      express.static(path.join(clientDistDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      }),
    );
    app.use(express.static(clientDistDir, { maxAge: '10m' }));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  } else {
    app.get('/', (_req: Request, res: Response) => {
      res.json({
        name: 'SK ASTC Board Unified Monitoring API',
        status: 'running',
        docs: '/api/v1/health',
      });
    });
  }

  // Centralized 404 for unknown API routes
  app.use('/api', (req: AuthenticatedRequest, res: Response) => {
    res.status(404).json({
      error: `Route not found: ${req.method} ${req.originalUrl}`,
      code: 'NOT_FOUND',
      requestId: req.requestId,
    });
  });

  // Centralized error handler (never leaks stack traces)
  app.use((err: unknown, req: AuthenticatedRequest, res: Response, _next: NextFunction) => {
    const e = err as { status?: number; type?: string; message?: string };
    if (e?.type === 'entity.parse.failed') {
      res.status(400).json({
        error: 'Malformed JSON request body',
        code: 'INVALID_JSON',
        requestId: req.requestId,
      });
      return;
    }
    if (e?.message === 'Origin not allowed by CORS policy') {
      res.status(403).json({
        error: 'Origin not allowed by CORS policy',
        code: 'CORS_FORBIDDEN',
        requestId: req.requestId,
      });
      return;
    }

    logEvent('error', 'unhandled_express_error', {
      requestId: req.requestId,
      message: e?.message || 'Internal error',
    });

    res.status(e?.status && e.status >= 400 ? e.status : 500).json({
      error: 'Internal Server Error',
      code: 'INTERNAL_ERROR',
      requestId: req.requestId,
    });
  });

  return app;
}
