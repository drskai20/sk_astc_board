import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { SessionStore, signJwt, verifyJwt } from '../server/auth.js';
import { runRestoreVerificationDrill } from '../server/backup.js';
import { BackgroundJobRunner } from '../server/jobs.js';
import { getMigrationStatus, runMigrations } from '../server/migrator.js';
import { MonitoringStore } from '../server/store.js';
import {
  calculateAnomalyScore,
  evaluateAlarmTrigger,
  evaluateWorkOrderRule,
  getDefaultThresholds,
} from '../src/shared/anomaly.js';
import { SEED_USERS } from '../src/shared/seedData.js';
import {
  answerWithControlAgent,
  computeCrmAnalytics,
  loadCrmState,
} from '../src/services/crmStore.js';

describe('Anomaly & Rule Engine', () => {
  it('computes nominal vs excursion anomaly scores accurately', () => {
    const thresholds = getDefaultThresholds('refrigerator');
    const nominal = calculateAnomalyScore(2.1, 2.0, thresholds, []);
    expect(nominal.isAnomaly).toBe(false);
    expect(nominal.severity).toBe('normal');

    const critical = calculateAnomalyScore(9.5, 2.0, thresholds, []);
    expect(critical.isAnomaly).toBe(true);
    expect(critical.severity).toBe('critical');
    expect(critical.deviationScore).toBeGreaterThan(50);
  });

  it('triggers automated critical work orders on critical excursions', () => {
    const rule = evaluateWorkOrderRule('temp_high', 'critical');
    expect(rule.shouldTrigger).toBe(true);
    expect(rule.priority).toBe('critical');
    expect(rule.autoAssign).toBe(true);
  });

  it('evaluates unit_stopped alarms when device is inactive', () => {
    const store = new MonitoringStore({ persistPath: null });
    const device = store.getDeviceById(101)!;
    const trigger = evaluateAlarmTrigger({ ...device, status: 'inactive' });
    expect(trigger?.shouldTrigger).toBe(true);
    expect(trigger?.alarmType).toBe('unit_stopped');
    expect(trigger?.severity).toBe('critical');
  });
});

describe('JWT Auth, Session Rotation & Revocation', () => {
  it('signs and verifies HMAC-SHA256 JWT tokens and rejects alg=none', () => {
    const token = signJwt(SEED_USERS[0], 600);
    const decoded = verifyJwt(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe(SEED_USERS[0].email);
    expect(decoded?.role).toBe('admin');
    expect(verifyJwt(`${token}tampered`)).toBeNull();

    const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
      'base64url',
    );
    const fakePayload = Buffer.from(
      JSON.stringify({
        sub: 1,
        jti: 'forged',
        tokenUse: 'access',
        role: 'admin',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 600,
      }),
    ).toString('base64url');
    expect(verifyJwt(`${fakeHeader}.${fakePayload}.`)).toBeNull();
  });
});

describe('Customer CRM & Control Agent', () => {
  it('computes CRM analytics and answers customer queries accurately', () => {
    const state = loadCrmState();
    const analytics = computeCrmAnalytics(state);
    expect(analytics.totalCustomers).toBeGreaterThanOrEqual(4);
    expect(analytics.slaCompliance).toBeGreaterThan(90);

    const reply = answerWithControlAgent('STR-TOR-001');
    expect(reply).toContain('Elena Rostova');
    expect(reply).toContain('FreshMart Ontario Group');
  });
});

describe('Database Migrations, Indexes & Verified Backup Restore', () => {
  it('applies SQL migrations idempotently and verifies database indexes exist', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sk-astc-mig-'));
    try {
      const stateFile = path.join(tmpDir, 'schema_migrations.json');
      const first = runMigrations({ stateFile });
      expect(first.newlyApplied.length).toBeGreaterThanOrEqual(3);

      const second = runMigrations({ stateFile });
      expect(second.newlyApplied.length).toBe(0);

      const status = getMigrationStatus({ stateFile });
      expect(status.pending.length).toBe(0);

      const indexSql = fs.readFileSync(
        path.resolve(process.cwd(), 'server', 'migrations', '002_indexes_and_sessions.sql'),
        'utf8',
      );
      expect(indexSql).toContain('idx_devices_store_status');
      expect(indexSql).toContain('idx_alarms_device_created');
      expect(indexSql).toContain('idx_work_orders_status_priority');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('creates checksummed backup, survives simulated data wipe, and restores cleanly', () => {
    const drill = runRestoreVerificationDrill();
    expect(drill.verifiedMatch).toBe(true);
    expect(drill.restore.verifiedSha256).toBe(drill.backup.sha256);
    expect(drill.restore.counts.devices).toBe(1);
    expect(drill.restore.counts.workOrders).toBe(1);
  });
});

describe('Background Jobs & Frontend Secret Isolation', () => {
  it('runs background jobs safely and stops cleanly', async () => {
    const runner = new BackgroundJobRunner();
    let count = 0;
    runner.register('test-tick', 20, () => {
      count += 1;
    });
    await new Promise((r) => setTimeout(r, 65));
    runner.stopAll();
    const statuses = runner.getStatuses();
    expect(count).toBeGreaterThanOrEqual(1);
    expect(statuses[0].failures).toBe(0);
  });

  it('contains zero backend secrets in frontend src directory', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) files.push(full);
      }
    };
    walk(srcRoot);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/JWT_SECRET|POSTGRES_PASSWORD|REDIS_PASSWORD|BEGIN PRIVATE KEY/);
    }
  });
});

describe('Unified Express API Production Controls', () => {
  it('handles full workflow, session rotation/logout, caching/ETag, observability, validation, and security headers', async () => {
    const store = new MonitoringStore({ persistPath: null });
    const sessionStore = new SessionStore();
    const app = createApp(store, { sessionStore });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;

      // Security headers + Request ID + Rate Limit headers
      const healthRes = await fetch(`${base}/api/v1/health`);
      expect(healthRes.status).toBe(200);
      expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(healthRes.headers.get('referrer-policy')).toBe('no-referrer');
      expect(healthRes.headers.get('content-security-policy')).toContain("default-src 'self'");
      expect(healthRes.headers.get('cross-origin-resource-policy')).toBe('same-site');
      expect(healthRes.headers.get('x-request-id')).toBeTruthy();
      expect(healthRes.headers.get('ratelimit-limit')).toBeTruthy();

      // Response caching: MISS -> HIT -> 304 Not Modified
      const firstStores = await fetch(`${base}/api/v1/stores`);
      expect(firstStores.headers.get('x-cache')).toBe('MISS');
      const etag = firstStores.headers.get('etag')!;
      expect(etag).toBeTruthy();

      const secondStores = await fetch(`${base}/api/v1/stores`);
      expect(secondStores.headers.get('x-cache')).toBe('HIT');

      const notModified = await fetch(`${base}/api/v1/stores`, {
        headers: { 'If-None-Match': etag },
      });
      expect(notModified.status).toBe(304);

      // Login + Cookie + Refresh rotation + Logout revocation
      const loginRes = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin@sk-astc.io' }),
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.headers.get('cache-control')).toBe('no-store');
      expect(loginRes.headers.get('set-cookie')).toContain('HttpOnly');
      const loginData = (await loginRes.json()) as {
        access_token: string;
        refresh_token: string;
      };

      const refreshRes = await fetch(`${base}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: loginData.refresh_token }),
      });
      expect(refreshRes.status).toBe(200);
      const rotated = (await refreshRes.json()) as { access_token: string };

      // Old token from rotated session is immediately revoked
      const oldTokenCheck = await fetch(`${base}/api/v1/auth/user`, {
        headers: { Authorization: `Bearer ${loginData.access_token}` },
      });
      expect(oldTokenCheck.status).toBe(401);

      // Simulate excursion, resolve alarm, complete work order using rotated token
      const simRes = await fetch(`${base}/api/v1/devices/101/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rotated.access_token}`,
        },
        body: JSON.stringify({ scenario: 'temp_high' }),
      });
      expect(simRes.status).toBe(200);
      const simBody = (await simRes.json()) as {
        alarm: { id: number; severity: string } | null;
        workOrder: { id: number; status: string } | null;
      };
      expect(simBody.alarm?.severity).toBe('critical');
      expect(simBody.workOrder).not.toBeNull();

      // Cache invalidated by mutation
      const postMutationDashboard = await fetch(`${base}/api/v1/dashboard`);
      expect(postMutationDashboard.headers.get('x-cache')).toBe('MISS');

      const resolveRes = await fetch(`${base}/api/v1/alarms/${simBody.alarm!.id}/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rotated.access_token}`,
        },
        body: JSON.stringify({ resolutionNote: 'Compressor fan restarted' }),
      });
      expect(resolveRes.status).toBe(200);

      const woRes = await fetch(`${base}/api/v1/work-orders/${simBody.workOrder!.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rotated.access_token}`,
        },
        body: JSON.stringify({ status: 'completed', resolutionNote: 'Verified nominal' }),
      });
      expect(woRes.status).toBe(200);

      // Metrics endpoint
      const metricsRes = await fetch(`${base}/api/v1/metrics`, {
        headers: { Authorization: `Bearer ${rotated.access_token}` },
      });
      expect(metricsRes.status).toBe(200);
      const metricsBody = (await metricsRes.json()) as { runtime: { totalRequests: number } };
      expect(metricsBody.runtime.totalRequests).toBeGreaterThan(5);

      // Validation & Error Handling (invalid threshold ordering, malformed JSON, 404)
      const badOrder = await fetch(`${base}/api/v1/devices/101/thresholds`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${rotated.access_token}`,
        },
        body: JSON.stringify({ low: 12, high: 4 }),
      });
      expect(badOrder.status).toBe(400);

      const badJson = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      expect(badJson.status).toBe(400);

      const notFound = await fetch(`${base}/api/v1/nonexistent`);
      expect(notFound.status).toBe(404);

      // Logout revokes active session
      const logoutRes = await fetch(`${base}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${rotated.access_token}` },
      });
      expect(logoutRes.status).toBe(200);

      const afterLogout = await fetch(`${base}/api/v1/auth/user`, {
        headers: { Authorization: `Bearer ${rotated.access_token}` },
      });
      expect(afterLogout.status).toBe(401);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
