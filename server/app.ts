import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import { authenticateUser, signJwt, verifyJwt } from './auth.js';
import { MonitoringStore } from './store.js';
import type {
  AlarmType,
  DeviceType,
  UnitType,
  UserProfile,
  UserRole,
  WorkOrderPriority,
  WorkOrderStatus,
} from '../src/shared/types.js';

const DEVICE_TYPES = new Set<DeviceType>(['refrigerator', 'display_case', 'freezer']);
const UNIT_TYPES = new Set<UnitType>(['full', 'half', 'chiller']);
const SCENARIOS = new Set(['temp_high', 'temp_low', 'door_open', 'unit_stopped', 'recover']);
const ALARM_TYPES = new Set<AlarmType>([
  'temp_low',
  'temp_high',
  'door_open',
  'unit_stopped',
  'power_loss',
]);
const PRIORITIES = new Set<WorkOrderPriority>(['low', 'medium', 'high', 'critical']);
const WORK_ORDER_STATUSES = new Set<WorkOrderStatus>([
  'open',
  'assigned',
  'in_progress',
  'completed',
  'closed',
]);

interface AuthenticatedRequest extends Request {
  actor?: UserProfile;
}

function extractActor(req: Request): UserProfile | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return null;
  const payload = verifyJwt(auth.slice(7).trim());
  if (!payload) return null;
  return {
    id: payload.sub,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    department: 'Authenticated Session',
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const actor = extractActor(req);
  if (!actor) {
    res.status(401).json({ error: 'Authentication required (Bearer JWT missing or invalid)' });
    return;
  }
  req.actor = actor;
  next();
}

function requireRole(allowed: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.actor || !allowed.includes(req.actor.role)) {
      res.status(403).json({ error: 'Insufficient role permissions for this operation' });
      return;
    }
    next();
  };
}

function parsePositiveInt(raw: string | string[] | undefined): number | null {
  const str = Array.isArray(raw) ? raw[0] : raw;
  if (!str || !/^\d+$/.test(str)) return null;
  const val = Number(str);
  return Number.isSafeInteger(val) && val > 0 ? val : null;
}

function cleanText(raw: unknown, maxLen = 160): string {
  if (typeof raw !== 'string') return '';
  return Array.from(raw)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim()
    .slice(0, maxLen);
}

function createRateLimiter(windowMs: number, maxRequests: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const record = hits.get(key);

    if (!record || record.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) {
        for (const [k, v] of hits) {
          if (v.resetAt <= now) hits.delete(k);
        }
      }
      next();
      return;
    }

    if (record.count >= maxRequests) {
      res.status(429).json({ error: 'Rate limit exceeded. Please retry shortly.' });
      return;
    }

    record.count += 1;
    next();
  };
}

export function createApp(store: MonitoringStore): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = process.env.ALLOWED_ORIGIN
    ? process.env.ALLOWED_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : [];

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
        if (allowedOrigins.length === 0) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: allowedOrigins.length > 0,
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));

  const generalLimiter = createRateLimiter(60_000, 180);
  const authLimiter = createRateLimiter(60_000, 25);
  app.use('/api', generalLimiter);

  // Health endpoint
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    const snap = store.getSnapshot();
    res.json({
      status: 'healthy',
      service: 'sk-astc-board',
      version: '1.0.0',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      metrics: snap.metrics,
    });
  });

  // Authentication endpoints
  app.post('/api/v1/auth/login', authLimiter, (req: Request, res: Response) => {
    const username = cleanText(req.body?.username || req.body?.email || '', 120);
    if (!username) {
      res.status(400).json({ error: 'username or email is required' });
      return;
    }
    const user = authenticateUser(username);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const accessToken = signJwt(user, 3600);
    res.json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      user,
    });
  });

  app.get('/api/v1/auth/user', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.actor });
  });

  // Unified dashboard snapshot (read-only live view)
  app.get('/api/v1/dashboard', (_req: Request, res: Response) => {
    res.json(store.getSnapshot());
  });

  // Stores
  app.get('/api/v1/stores', (_req: Request, res: Response) => {
    const stores = store.getStores();
    res.json({ count: stores.length, data: stores });
  });

  app.get('/api/v1/stores/:id', (req: Request, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid store ID' });
      return;
    }
    const found = store.getStoreById(id);
    if (!found) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    res.json({
      ...found,
      devices: store.getDevices({ storeId: id }),
      alarms: store.getAlarms({ storeId: id }),
      workOrders: store.getWorkOrders({ storeId: id }),
    });
  });

  // Devices
  app.get('/api/v1/devices', (req: Request, res: Response) => {
    const storeId = req.query.storeId ? parsePositiveInt(String(req.query.storeId)) ?? undefined : undefined;
    const type = req.query.type ? cleanText(req.query.type, 32) : undefined;
    const status = req.query.status ? cleanText(req.query.status, 32) : undefined;
    const devices = store.getDevices({ storeId, type, status });
    res.json({ count: devices.length, data: devices });
  });

  app.post(
    '/api/v1/devices',
    requireAuth,
    requireRole(['admin', 'manager']),
    (req: AuthenticatedRequest, res: Response) => {
      const storeId = parsePositiveInt(String(req.body?.storeId ?? ''));
      const name = cleanText(req.body?.name, 100);
      const type = req.body?.type as DeviceType;
      const unitType = req.body?.unitType as UnitType;
      const manufacturer = cleanText(req.body?.manufacturer, 80);
      const capacity = req.body?.capacity !== undefined ? Number(req.body.capacity) : 1000;

      if (
        !storeId ||
        !name ||
        !DEVICE_TYPES.has(type) ||
        !UNIT_TYPES.has(unitType) ||
        !Number.isFinite(capacity) ||
        capacity <= 0 ||
        capacity > 50000
      ) {
        res.status(400).json({ error: 'Invalid device registration parameters' });
        return;
      }

      const created = store.registerDevice(
        { storeId, name, type, unitType, manufacturer, capacity },
        req.actor!,
      );
      res.status(201).json(created);
    },
  );

  app.get('/api/v1/devices/:id', (req: Request, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid device ID' });
      return;
    }
    const device = store.getDeviceById(id);
    if (!device) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    res.json(device);
  });

  app.get('/api/v1/devices/:id/status', (req: Request, res: Response) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid device ID' });
      return;
    }
    const device = store.getDeviceById(id);
    if (!device) {
      res.status(404).json({ error: 'Device not found' });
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
        res.status(400).json({ error: 'Invalid device ID' });
        return;
      }

      const sanitized: Record<string, number> = {};
      for (const key of ['low', 'high', 'criticalLow', 'criticalHigh'] as const) {
        if (req.body?.[key] !== undefined) {
          const val = Number(req.body[key]);
          if (!Number.isFinite(val) || val < -60 || val > 80) {
            res.status(400).json({ error: `Invalid threshold value for ${key}` });
            return;
          }
          sanitized[key] = val;
        }
      }

      const updated = store.updateDeviceThresholds(id, sanitized, req.actor!);
      if (!updated) {
        res.status(404).json({ error: 'Device not found' });
        return;
      }
      res.json(updated);
    },
  );

  app.post(
    '/api/v1/devices/:id/simulate',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = parsePositiveInt(req.params.id);
      const scenario = String(req.body?.scenario ?? 'temp_high');
      if (!id || !SCENARIOS.has(scenario)) {
        res.status(400).json({ error: 'Invalid device ID or simulation scenario' });
        return;
      }
      const result = store.simulateExcursion(
        id,
        scenario as 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
        req.actor!,
      );
      if (!result) {
        res.status(404).json({ error: 'Device not found' });
        return;
      }
      res.json(result);
    },
  );

  // Temperature monitoring
  app.get('/api/v1/monitoring/temp/:deviceId/history', (req: Request, res: Response) => {
    const deviceId = parsePositiveInt(req.params.deviceId);
    if (!deviceId) {
      res.status(400).json({ error: 'Invalid device ID' });
      return;
    }
    res.json(store.getTemperatureHistory(deviceId));
  });

  app.get('/api/v1/monitoring/temp/current/:deviceId', (req: Request, res: Response) => {
    const deviceId = parsePositiveInt(req.params.deviceId);
    if (!deviceId) {
      res.status(400).json({ error: 'Invalid device ID' });
      return;
    }
    const device = store.getDeviceById(deviceId);
    if (!device) {
      res.status(404).json({ error: 'Device not found' });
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
    const storeId = req.query.storeId ? parsePositiveInt(String(req.query.storeId)) ?? undefined : undefined;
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
        res.status(400).json({ error: 'Invalid alarm ID' });
        return;
      }
      const alarm = store.acknowledgeAlarm(id, req.actor!);
      if (!alarm) {
        res.status(404).json({ error: 'Alarm not found' });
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
        res.status(400).json({ error: 'Invalid alarm ID' });
        return;
      }
      const note = cleanText(req.body?.resolutionNote, 240) || 'Resolved by operations engineer';
      const alarm = store.resolveAlarm(id, note, req.actor!);
      if (!alarm) {
        res.status(404).json({ error: 'Alarm not found' });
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
        res.status(400).json({ error: 'Invalid alarm ID' });
        return;
      }
      const result = store.escalateAlarm(id, req.actor!);
      if (!result) {
        res.status(404).json({ error: 'Alarm not found' });
        return;
      }
      res.json(result);
    },
  );

  // Work orders
  app.get('/api/v1/work-orders', (req: Request, res: Response) => {
    const status = req.query.status ? cleanText(req.query.status, 32) : undefined;
    const storeId = req.query.storeId ? parsePositiveInt(String(req.query.storeId)) ?? undefined : undefined;
    const data = store.getWorkOrders({ status, storeId });
    res.json({ count: data.length, data });
  });

  app.post(
    '/api/v1/work-orders/automate',
    requireAuth,
    requireRole(['admin', 'manager', 'technician']),
    (req: AuthenticatedRequest, res: Response) => {
      const storeId = parsePositiveInt(String(req.body?.storeId ?? ''));
      const deviceId = parsePositiveInt(String(req.body?.deviceId ?? ''));
      const alarmType = req.body?.alarmType as AlarmType;
      const priority = (req.body?.priority || 'medium') as WorkOrderPriority;

      if (!storeId || !deviceId || !ALARM_TYPES.has(alarmType) || !PRIORITIES.has(priority)) {
        res.status(400).json({ error: 'Invalid work order parameters' });
        return;
      }
      const created = store.createWorkOrder(
        { storeId, deviceId, alarmType, priority, autoGenerated: true },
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
        res.status(400).json({ error: 'Invalid work order ID' });
        return;
      }
      const assignedTo = req.body?.assignedTo ? cleanText(req.body.assignedTo, 80) : undefined;
      const updated = store.assignWorkOrder(id, assignedTo, req.actor!);
      if (!updated) {
        res.status(404).json({ error: 'Work order not found' });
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
      const status = req.body?.status as WorkOrderStatus;
      if (!id || !WORK_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid work order ID or status' });
        return;
      }
      const note = req.body?.resolutionNote ? cleanText(req.body.resolutionNote, 240) : undefined;
      const updated = store.updateWorkOrderStatus(id, status, note, req.actor!);
      if (!updated) {
        res.status(404).json({ error: 'Work order not found' });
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
      const logs = store.getAuditLogs();
      res.json({ count: logs.length, data: logs });
    },
  );

  // Server-Sent Events stream with connection cap
  let activeSseClients = 0;
  const MAX_SSE_CLIENTS = 100;

  app.get('/api/v1/stream', (req: Request, res: Response) => {
    if (activeSseClients >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'Telemetry stream capacity reached' });
      return;
    }

    activeSseClients += 1;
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
      unsubscribe();
      res.end();
    });
  });

  // Serve built unified web/PWA frontend in production
  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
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

  return app;
}
