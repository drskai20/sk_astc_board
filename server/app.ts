import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import { authenticateUser, signJwt, verifyJwt } from './auth.js';
import { MonitoringStore } from './store.js';
import { SEED_USERS } from '../src/shared/seedData.js';
import type { UserProfile, WorkOrderStatus } from '../src/shared/types.js';

function getActor(req: Request): UserProfile {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const payload = verifyJwt(auth.slice(7));
    if (payload) {
      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        department: 'Authenticated Session',
      };
    }
  }
  return SEED_USERS[0];
}

export function createApp(store: MonitoringStore): express.Express {
  const app = express();

  app.use(compression());
  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',') : '*',
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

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
  app.post('/api/v1/auth/login', (req: Request, res: Response) => {
    const username = String(req.body?.username || req.body?.email || 'admin@sk-astc.io');
    const user = authenticateUser(username);
    const accessToken = signJwt(user, 3600);
    res.json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      user,
    });
  });

  app.get('/api/v1/auth/user', (req: Request, res: Response) => {
    const user = getActor(req);
    res.json({ user });
  });

  // Unified dashboard snapshot
  app.get('/api/v1/dashboard', (_req: Request, res: Response) => {
    res.json(store.getSnapshot());
  });

  // Stores
  app.get('/api/v1/stores', (_req: Request, res: Response) => {
    const stores = store.getStores();
    res.json({ count: stores.length, data: stores });
  });

  app.get('/api/v1/stores/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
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
    const storeId = req.query.storeId ? Number(req.query.storeId) : undefined;
    const type = req.query.type ? String(req.query.type) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const devices = store.getDevices({ storeId, type, status });
    res.json({ count: devices.length, data: devices });
  });

  app.post('/api/v1/devices', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { storeId, name, type, unitType, manufacturer, capacity } = req.body ?? {};
    if (!storeId || !name || !type || !unitType) {
      res.status(400).json({ error: 'storeId, name, type, and unitType are required' });
      return;
    }
    const created = store.registerDevice(
      {
        storeId: Number(storeId),
        name: String(name),
        type,
        unitType,
        manufacturer,
        capacity: capacity ? Number(capacity) : undefined,
      },
      actor,
    );
    res.status(201).json(created);
  });

  app.get('/api/v1/devices/:id', (req: Request, res: Response) => {
    const device = store.getDeviceById(Number(req.params.id));
    if (!device) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    res.json(device);
  });

  app.get('/api/v1/devices/:id/status', (req: Request, res: Response) => {
    const device = store.getDeviceById(Number(req.params.id));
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

  app.patch('/api/v1/devices/:id/thresholds', (req: Request, res: Response) => {
    const actor = getActor(req);
    const updated = store.updateDeviceThresholds(Number(req.params.id), req.body ?? {}, actor);
    if (!updated) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/v1/devices/:id/simulate', (req: Request, res: Response) => {
    const actor = getActor(req);
    const scenario = req.body?.scenario ?? 'temp_high';
    const result = store.simulateExcursion(Number(req.params.id), scenario, actor);
    if (!result) {
      res.status(404).json({ error: 'Device not found' });
      return;
    }
    res.json(result);
  });

  // Temperature monitoring
  app.get('/api/v1/monitoring/temp/:deviceId/history', (req: Request, res: Response) => {
    const deviceId = Number(req.params.deviceId);
    const history = store.getTemperatureHistory(deviceId);
    res.json(history);
  });

  app.get('/api/v1/monitoring/temp/current/:deviceId', (req: Request, res: Response) => {
    const device = store.getDeviceById(Number(req.params.deviceId));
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
    const storeId = req.query.storeId ? Number(req.query.storeId) : undefined;
    const unresolvedOnly = req.query.unresolved === 'true';
    const alarms = store.getAlarms({ storeId, unresolvedOnly });
    res.json({ count: alarms.length, data: alarms });
  });

  app.post('/api/v1/alarms/:id/acknowledge', (req: Request, res: Response) => {
    const alarm = store.acknowledgeAlarm(Number(req.params.id), getActor(req));
    if (!alarm) {
      res.status(404).json({ error: 'Alarm not found' });
      return;
    }
    res.json(alarm);
  });

  app.post('/api/v1/alarms/:id/resolve', (req: Request, res: Response) => {
    const note = String(req.body?.resolutionNote || 'Resolved by operations engineer');
    const alarm = store.resolveAlarm(Number(req.params.id), note, getActor(req));
    if (!alarm) {
      res.status(404).json({ error: 'Alarm not found' });
      return;
    }
    res.json(alarm);
  });

  app.post('/api/v1/alarms/:id/escalate', (req: Request, res: Response) => {
    const result = store.escalateAlarm(Number(req.params.id), getActor(req));
    if (!result) {
      res.status(404).json({ error: 'Alarm not found' });
      return;
    }
    res.json(result);
  });

  // Work orders
  app.get('/api/v1/work-orders', (req: Request, res: Response) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const storeId = req.query.storeId ? Number(req.query.storeId) : undefined;
    const data = store.getWorkOrders({ status, storeId });
    res.json({ count: data.length, data });
  });

  app.post('/api/v1/work-orders/automate', (req: Request, res: Response) => {
    const { storeId, deviceId, alarmType, priority } = req.body ?? {};
    if (!storeId || !deviceId || !alarmType) {
      res.status(400).json({ error: 'storeId, deviceId, and alarmType are required' });
      return;
    }
    const created = store.createWorkOrder(
      {
        storeId: Number(storeId),
        deviceId: Number(deviceId),
        alarmType,
        priority,
        autoGenerated: true,
      },
      getActor(req),
    );
    res.status(201).json(created);
  });

  app.post('/api/v1/work-orders/:id/assign', (req: Request, res: Response) => {
    const updated = store.assignWorkOrder(
      Number(req.params.id),
      req.body?.assignedTo ? String(req.body.assignedTo) : undefined,
      getActor(req),
    );
    if (!updated) {
      res.status(404).json({ error: 'Work order not found' });
      return;
    }
    res.json(updated);
  });

  app.patch('/api/v1/work-orders/:id/status', (req: Request, res: Response) => {
    const status = req.body?.status as WorkOrderStatus;
    if (!status) {
      res.status(400).json({ error: 'status is required' });
      return;
    }
    const updated = store.updateWorkOrderStatus(
      Number(req.params.id),
      status,
      req.body?.resolutionNote ? String(req.body.resolutionNote) : undefined,
      getActor(req),
    );
    if (!updated) {
      res.status(404).json({ error: 'Work order not found' });
      return;
    }
    res.json(updated);
  });

  // Audit logs
  app.get('/api/v1/audit-logs', (_req: Request, res: Response) => {
    const logs = store.getAuditLogs();
    res.json({ count: logs.length, data: logs });
  });

  // Server-Sent Events stream for real-time telemetry without WebSocket requirement
  app.get('/api/v1/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'snapshot.init', payload: store.getSnapshot() })}\n\n`);

    const unsubscribe = store.subscribe((event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    req.on('close', () => {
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
        name: 'SK ASTC Board / Altimetrik Store Monitoring API',
        status: 'running',
        docs: '/api/v1/health',
      });
    });
  }

  return app;
}
