import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { signJwt, verifyJwt } from '../server/auth.js';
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

describe('JWT Auth', () => {
  it('signs and verifies HMAC-SHA256 JWT tokens', () => {
    const token = signJwt(SEED_USERS[0], 600);
    const decoded = verifyJwt(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe(SEED_USERS[0].email);
    expect(decoded?.role).toBe('admin');
    expect(verifyJwt(`${token}tampered`)).toBeNull();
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

describe('Unified Express API Workflow', () => {
  it('handles health, simulation, alarm resolution, and work-order lifecycle end-to-end', async () => {
    const store = new MonitoringStore({ persistPath: null });
    const app = createApp(store);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;

      const healthRes = await fetch(`${base}/api/v1/health`);
      expect(healthRes.status).toBe(200);
      const healthBody = (await healthRes.json()) as { status: string; metrics: { totalDevices: number } };
      expect(healthBody.status).toBe('healthy');
      expect(healthBody.metrics.totalDevices).toBeGreaterThanOrEqual(6);

      // Login
      const loginRes = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin@sk-astc.io' }),
      });
      expect(loginRes.status).toBe(200);
      const { access_token: token } = (await loginRes.json()) as { access_token: string };

      // Simulate high-temp excursion on device 101
      const simRes = await fetch(`${base}/api/v1/devices/101/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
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

      // Resolve alarm & complete work order
      const resolveRes = await fetch(`${base}/api/v1/alarms/${simBody.alarm!.id}/resolve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ resolutionNote: 'Compressor fan restarted' }),
      });
      expect(resolveRes.status).toBe(200);

      const woRes = await fetch(`${base}/api/v1/work-orders/${simBody.workOrder!.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'completed', resolutionNote: 'Verified nominal' }),
      });
      expect(woRes.status).toBe(200);
      const woBody = (await woRes.json()) as { status: string };
      expect(woBody.status).toBe('completed');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('enforces authentication, RBAC permissions, input validation, and security headers', async () => {
    const store = new MonitoringStore({ persistPath: null });
    const app = createApp(store);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;

      // Security headers check
      const healthRes = await fetch(`${base}/api/v1/health`);
      expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(healthRes.headers.get('referrer-policy')).toBe('no-referrer');
      expect(healthRes.headers.get('content-security-policy')).toContain("default-src 'self'");

      // Unauthenticated mutation blocked with 401
      const unauthSim = await fetch(`${base}/api/v1/devices/101/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: 'temp_high' }),
      });
      expect(unauthSim.status).toBe(401);

      // Unauthenticated audit log read blocked with 401
      const unauthAudit = await fetch(`${base}/api/v1/audit-logs`);
      expect(unauthAudit.status).toBe(401);

      // Auditor role blocked from admin/manager device creation with 403
      const auditorLogin = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'auditor@sk-astc.io' }),
      });
      const { access_token: auditorToken } = (await auditorLogin.json()) as {
        access_token: string;
      };
      const forbiddenCreate = await fetch(`${base}/api/v1/devices`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auditorToken}`,
        },
        body: JSON.stringify({
          storeId: 1,
          name: 'Unauthorized Unit',
          type: 'refrigerator',
          unitType: 'full',
        }),
      });
      expect(forbiddenCreate.status).toBe(403);

      // Invalid threshold range rejected with 400
      const adminLogin = await fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin@sk-astc.io' }),
      });
      const { access_token: adminToken } = (await adminLogin.json()) as { access_token: string };
      const badThreshold = await fetch(`${base}/api/v1/devices/101/thresholds`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ high: 9999 }),
      });
      expect(badThreshold.status).toBe(400);

      // Reject alg=none forged JWT
      const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
        'base64url',
      );
      const fakePayload = Buffer.from(
        JSON.stringify({ sub: 1, role: 'admin', exp: Math.floor(Date.now() / 1000) + 600 }),
      ).toString('base64url');
      expect(verifyJwt(`${fakeHeader}.${fakePayload}.`)).toBeNull();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
