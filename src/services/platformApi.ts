import {
  calculateAnomalyScore,
  evaluateAlarmTrigger,
  evaluateWorkOrderRule,
  getDefaultThresholds,
} from '../shared/anomaly';
import {
  createSeedAlarms,
  createSeedAuditLogs,
  createSeedDevices,
  createSeedHistory,
  createSeedStores,
  createSeedWorkOrders,
  SEED_USERS,
  TECHNICIANS,
} from '../shared/seedData';
import type {
  Alarm,
  AlertThresholds,
  AuditLogEntry,
  DashboardSnapshot,
  Device,
  TemperatureReading,
  UserProfile,
  WorkOrder,
  WorkOrderCreateParams,
  WorkOrderStatus,
} from '../shared/types';

export type ConnectionMode = 'live-api' | 'edge-pwa';

const STORAGE_STATE_KEY = 'sk_astc_edge_state_v1';
const STORAGE_API_URL_KEY = 'sk_astc_api_base_url';
const STORAGE_TOKEN_KEY = 'sk_astc_auth_token';

interface EdgeState {
  stores: DashboardSnapshot['stores'];
  devices: Device[];
  alarms: Alarm[];
  workOrders: WorkOrder[];
  auditLogs: AuditLogEntry[];
  historyByDevice: Record<number, TemperatureReading[]>;
  nextId: number;
}

function createFreshEdgeState(): EdgeState {
  const now = Date.now();
  const stores = createSeedStores();
  const devices = createSeedDevices(now);
  return {
    stores,
    devices,
    alarms: createSeedAlarms(now),
    workOrders: createSeedWorkOrders(now),
    auditLogs: createSeedAuditLogs(now),
    historyByDevice: createSeedHistory(devices, now),
    nextId: 9100,
  };
}

function loadEdgeState(): EdgeState {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EdgeState;
      if (parsed.stores && parsed.devices && parsed.alarms && parsed.workOrders) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const fresh = createFreshEdgeState();
  saveEdgeState(fresh);
  return fresh;
}

function saveEdgeState(state: EdgeState): void {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota issues
  }
}

function buildSnapshot(state: EdgeState): DashboardSnapshot {
  const activeStores = state.stores.filter((s) => s.open).length;
  const onlineDevices = state.devices.filter((d) => d.status === 'active').length;
  const unresolvedAlarms = state.alarms.filter((a) => !a.resolvedAt);
  const criticalAlarms = unresolvedAlarms.filter((a) => a.severity === 'critical').length;
  const openWorkOrders = state.workOrders.filter(
    (wo) => wo.status !== 'completed' && wo.status !== 'closed',
  ).length;
  const avgCompliance =
    state.stores.reduce((sum, s) => sum + s.complianceScore, 0) / Math.max(1, state.stores.length);

  return {
    stores: state.stores,
    devices: state.devices,
    alarms: state.alarms,
    workOrders: state.workOrders,
    auditLogs: state.auditLogs,
    historyByDevice: state.historyByDevice,
    metrics: {
      totalManagedLocations: 2500 + state.stores.length,
      activeStores,
      totalDevices: state.devices.length,
      onlineDevices,
      activeAlarms: unresolvedAlarms.length,
      criticalAlarms,
      openWorkOrders,
      complianceRate: Math.round(avgCompliance * 10) / 10,
      averageMttrHours: 2.4,
      crmSyncedCount: state.workOrders.filter((wo) => wo.crmSynced).length,
    },
  };
}

export class PlatformClient {
  private mode: ConnectionMode = 'edge-pwa';
  private apiBaseUrl = '';
  private token: string | null = null;
  private currentUser: UserProfile = SEED_USERS[0];
  private edgeState: EdgeState = loadEdgeState();
  private listeners = new Set<(snapshot: DashboardSnapshot, mode: ConnectionMode) => void>();
  private eventSource: EventSource | null = null;
  private edgeTimer: number | null = null;

  constructor() {
    try {
      this.apiBaseUrl = localStorage.getItem(STORAGE_API_URL_KEY) || '';
      this.token = localStorage.getItem(STORAGE_TOKEN_KEY);
    } catch {
      this.apiBaseUrl = '';
    }
  }

  getMode(): ConnectionMode {
    return this.mode;
  }

  getApiBaseUrl(): string {
    return this.apiBaseUrl;
  }

  getCurrentUser(): UserProfile {
    return this.currentUser;
  }

  subscribe(listener: (snapshot: DashboardSnapshot, mode: ConnectionMode) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(snapshot: DashboardSnapshot): void {
    for (const listener of this.listeners) {
      listener(snapshot, this.mode);
    }
  }

  private resolveUrl(path: string): string {
    const base = this.apiBaseUrl.trim().replace(/\/+$/, '');
    return base ? `${base}${path}` : path;
  }

  private headers(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    return headers;
  }

  private async fetchWithRetry(
    url: string,
    init?: RequestInit,
    retries = 2,
    timeoutMs = 3500,
  ): Promise<Response> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        window.clearTimeout(timer);
        if (res.status >= 500 && res.status < 600 && attempt < retries) {
          await new Promise((r) => window.setTimeout(r, 150 * Math.pow(2, attempt)));
          continue;
        }
        return res;
      } catch (err) {
        window.clearTimeout(timer);
        lastError = err;
        if (attempt < retries) {
          await new Promise((r) => window.setTimeout(r, 150 * Math.pow(2, attempt)));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Network request failed after retries');
  }

  private async ensureLiveToken(): Promise<void> {
    if (this.mode !== 'live-api' || this.token) return;
    try {
      const res = await this.fetchWithRetry(this.resolveUrl('/api/v1/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: this.currentUser.email }),
      });
      if (res.ok) {
        const data = (await res.json()) as { access_token: string; user: UserProfile };
        this.token = data.access_token;
        this.currentUser = data.user;
      }
    } catch {
      // ignore token bootstrap failure
    }
  }

  async initialize(): Promise<{ snapshot: DashboardSnapshot; mode: ConnectionMode }> {
    this.cleanupConnections();

    // Probe backend health quickly; on GitHub Pages static hosting, fallback immediately to Edge PWA mode
    const isGitHubPages = typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
    if (!isGitHubPages || this.apiBaseUrl) {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 1800);
        const res = await fetch(this.resolveUrl('/api/v1/health'), { signal: controller.signal });
        window.clearTimeout(timer);
        if (res.ok) {
          this.mode = 'live-api';
          const dashRes = await fetch(this.resolveUrl('/api/v1/dashboard'), {
            headers: this.headers(),
          });
          if (dashRes.ok) {
            const snapshot = (await dashRes.json()) as DashboardSnapshot;
            this.connectLiveStream();
            this.notify(snapshot);
            return { snapshot, mode: this.mode };
          }
        }
      } catch {
        // Fallback to Edge PWA simulation mode
      }
    }

    this.mode = 'edge-pwa';
    this.startEdgeTicker();
    const snapshot = buildSnapshot(this.edgeState);
    this.notify(snapshot);
    return { snapshot, mode: this.mode };
  }

  async setCustomApiUrl(url: string): Promise<{ snapshot: DashboardSnapshot; mode: ConnectionMode }> {
    const trimmed = url.trim().replace(/\/+$/, '');
    if (trimmed) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Unsupported protocol');
        }
        this.apiBaseUrl = parsed.origin + parsed.pathname.replace(/\/+$/, '');
      } catch {
        this.apiBaseUrl = '';
      }
    } else {
      this.apiBaseUrl = '';
    }
    try {
      if (this.apiBaseUrl) {
        localStorage.setItem(STORAGE_API_URL_KEY, this.apiBaseUrl);
      } else {
        localStorage.removeItem(STORAGE_API_URL_KEY);
      }
    } catch {
      // ignore
    }
    return this.initialize();
  }

  private cleanupConnections(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    if (this.edgeTimer !== null) {
      window.clearInterval(this.edgeTimer);
      this.edgeTimer = null;
    }
  }

  private connectLiveStream(): void {
    try {
      const es = new EventSource(this.resolveUrl('/api/v1/stream'));
      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as { type: string; payload: DashboardSnapshot };
          if (parsed.payload && parsed.payload.devices) {
            this.notify(parsed.payload);
          }
        } catch {
          // ignore malformed event
        }
      };
      this.eventSource = es;
    } catch {
      // ignore if EventSource unavailable
    }
  }

  private startEdgeTicker(): void {
    this.edgeTimer = window.setInterval(() => {
      this.tickEdgeTelemetry();
    }, 5000);
  }

  private appendEdgeAudit(
    action: AuditLogEntry['action'],
    resource: string,
    details: string,
  ): void {
    const entry: AuditLogEntry = {
      id: ++this.edgeState.nextId,
      userId: this.currentUser.id,
      userEmail: this.currentUser.email,
      role: this.currentUser.role,
      action,
      resource,
      details,
      timestamp: new Date().toISOString(),
    };
    this.edgeState.auditLogs = [entry, ...this.edgeState.auditLogs].slice(0, 200);
  }

  private recordEdgeReading(device: Device): void {
    const recent = this.edgeState.historyByDevice[device.id] ?? [];
    const score = calculateAnomalyScore(
      device.temperature,
      device.baselineTemperature,
      device.thresholds,
      recent,
    ).deviationScore;

    const reading: TemperatureReading = {
      timestamp: new Date().toISOString(),
      temperature: device.temperature,
      humidity: device.humidity,
      deviceId: device.id,
      anomalyScore: score,
    };

    this.edgeState.historyByDevice[device.id] = [...recent, reading].slice(-36);

    const trigger = evaluateAlarmTrigger(device, this.edgeState.historyByDevice[device.id]);
    if (!trigger || !trigger.shouldTrigger) return;

    device.isAlarmed = true;
    const existing = this.edgeState.alarms.find(
      (a) => a.deviceId === device.id && !a.resolvedAt && a.alarmType === trigger.alarmType,
    );
    if (existing) {
      existing.value = device.temperature;
      existing.severity = trigger.severity;
      existing.message = trigger.message;
      return;
    }

    const store = this.edgeState.stores.find((s) => s.id === device.storeId);
    const alarmId = ++this.edgeState.nextId;
    const rule = evaluateWorkOrderRule(trigger.alarmType, trigger.severity);
    let workOrderId: number | null = null;

    if (rule.shouldTrigger) {
      const woId = ++this.edgeState.nextId;
      workOrderId = woId;
      const now = new Date().toISOString();
      const autoTech = rule.priority === 'critical' ? TECHNICIANS[woId % TECHNICIANS.length] : null;
      const wo: WorkOrder = {
        id: woId,
        workOrderNumber: `WO-2026-${woId}`,
        storeId: device.storeId,
        storeName: store?.name ?? `Store #${device.storeId}`,
        deviceId: device.id,
        deviceName: device.name,
        alarmId,
        alarmType: trigger.alarmType,
        priority: rule.priority,
        status: autoTech ? 'assigned' : 'open',
        assignedTo: autoTech,
        autoGenerated: true,
        crmSynced: true,
        resolutionNote: null,
        createdAt: now,
        updatedAt: now,
        resolvedAt: null,
      };
      this.edgeState.workOrders = [wo, ...this.edgeState.workOrders];
      this.appendEdgeAudit(
        'create_work_order',
        `work_order:${wo.workOrderNumber}`,
        `Auto-generated ${wo.priority} work order for ${device.name}`,
      );
    }

    const alarm: Alarm = {
      id: alarmId,
      storeId: device.storeId,
      storeName: store?.name ?? `Store #${device.storeId}`,
      deviceId: device.id,
      deviceName: device.name,
      alarmType: trigger.alarmType,
      severity: trigger.severity,
      value: device.temperature,
      threshold: trigger.threshold,
      message: trigger.message,
      confirmed: false,
      acknowledgedBy: null,
      acknowledgedAt: null,
      resolvedAt: null,
      resolutionNote: null,
      triggeredWorkOrder: Boolean(workOrderId),
      workOrderId,
      createdAt: new Date().toISOString(),
    };
    this.edgeState.alarms = [alarm, ...this.edgeState.alarms];
  }

  private tickEdgeTelemetry(): void {
    for (const device of this.edgeState.devices) {
      if (device.status === 'active') {
        const pull = (device.baselineTemperature - device.temperature) * 0.08;
        const jitter = (Math.random() - 0.5) * 0.35;
        device.temperature = Math.round((device.temperature + pull + jitter) * 100) / 100;
        device.humidity = Math.max(
          42,
          Math.min(82, Math.round(device.humidity + (Math.random() - 0.5) * 2)),
        );
        device.lastStatusUpdate = new Date().toISOString();
      }
      this.recordEdgeReading(device);
    }
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  private async refreshLive(): Promise<DashboardSnapshot> {
    const res = await this.fetchWithRetry(this.resolveUrl('/api/v1/dashboard'), {
      headers: this.headers(),
    });
    const snapshot = (await res.json()) as DashboardSnapshot;
    this.notify(snapshot);
    return snapshot;
  }

  async login(emailOrRole: string): Promise<UserProfile> {
    if (this.mode === 'live-api') {
      const res = await fetch(this.resolveUrl('/api/v1/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: emailOrRole }),
      });
      const data = (await res.json()) as { access_token: string; user: UserProfile };
      this.token = data.access_token;
      this.currentUser = data.user;
      try {
        localStorage.setItem(STORAGE_TOKEN_KEY, data.access_token);
      } catch {
        // ignore
      }
      await this.refreshLive();
      return data.user;
    }

    const found =
      SEED_USERS.find(
        (u) => u.email.toLowerCase() === emailOrRole.toLowerCase() || u.role === emailOrRole,
      ) ?? SEED_USERS[0];
    this.currentUser = found;
    this.appendEdgeAudit('login', `session:${found.role}`, `Switched active RBAC persona to ${found.name}`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
    return found;
  }

  async registerDevice(input: {
    storeId: number;
    name: string;
    type: Device['type'];
    unitType: Device['unitType'];
    manufacturer: string;
    capacity: number;
  }): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl('/api/v1/devices'), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(input),
      });
      await this.refreshLive();
      return;
    }

    const id = ++this.edgeState.nextId;
    const baselineTemperature = input.type === 'freezer' ? -19.0 : input.type === 'display_case' ? 3.2 : 2.0;
    const device: Device = {
      id,
      storeId: input.storeId,
      storageId: id,
      name: input.name,
      type: input.type,
      unitType: input.unitType,
      status: 'active',
      temperature: baselineTemperature,
      baselineTemperature,
      humidity: input.type === 'freezer' ? 54 : 64,
      doorOpen: false,
      isMonitored: true,
      isAlarmed: false,
      capacity: input.capacity,
      manufacturer: input.manufacturer,
      serialNumber: `SK-${input.type.slice(0, 3).toUpperCase()}-${id}`,
      lastStatusUpdate: new Date().toISOString(),
      thresholds: getDefaultThresholds(input.type),
    };
    this.edgeState.devices.push(device);
    this.edgeState.historyByDevice[id] = createSeedHistory([device])[id];
    this.appendEdgeAudit('view_device', `device:${id}`, `Registered new unit "${device.name}"`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async updateThresholds(deviceId: number, thresholds: Partial<AlertThresholds>): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl(`/api/v1/devices/${deviceId}/thresholds`), {
        method: 'PATCH',
        headers: this.headers(),
        body: JSON.stringify(thresholds),
      });
      await this.refreshLive();
      return;
    }

    const device = this.edgeState.devices.find((d) => d.id === deviceId);
    if (!device) return;
    device.thresholds = { ...device.thresholds, ...thresholds };
    this.appendEdgeAudit(
      'update_threshold',
      `device:${device.id}`,
      `Updated thresholds for ${device.name} (${device.thresholds.low}°C to ${device.thresholds.high}°C)`,
    );
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async simulateExcursion(
    deviceId: number,
    scenario: 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
  ): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await this.fetchWithRetry(this.resolveUrl(`/api/v1/devices/${deviceId}/simulate`), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ scenario }),
      });
      await this.refreshLive();
      return;
    }

    const device = this.edgeState.devices.find((d) => d.id === deviceId);
    if (!device) return;

    if (scenario === 'recover') {
      device.temperature = device.baselineTemperature;
      device.doorOpen = false;
      device.status = 'active';
      device.isAlarmed = false;
      for (const alarm of this.edgeState.alarms) {
        if (alarm.deviceId === device.id && !alarm.resolvedAt) {
          alarm.resolvedAt = new Date().toISOString();
          alarm.resolutionNote = 'Unit stabilized back to baseline';
        }
      }
    } else if (scenario === 'temp_high') {
      device.status = 'active';
      device.temperature = Math.round((device.thresholds.criticalHigh + 1.4) * 10) / 10;
    } else if (scenario === 'temp_low') {
      device.status = 'active';
      device.temperature = Math.round((device.thresholds.criticalLow - 1.2) * 10) / 10;
    } else if (scenario === 'door_open') {
      device.status = 'active';
      device.doorOpen = true;
      device.temperature = Math.round((device.thresholds.high + 0.8) * 10) / 10;
    } else if (scenario === 'unit_stopped') {
      device.status = 'inactive';
    }

    device.lastStatusUpdate = new Date().toISOString();
    this.recordEdgeReading(device);
    this.appendEdgeAudit(
      'simulate_excursion',
      `device:${device.id}`,
      `Executed "${scenario}" simulation on ${device.name}`,
    );
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async controlDevice(
    deviceId: number,
    action: { type: 'setpoint_delta'; delta: number } | { type: 'toggle_door' } | { type: 'toggle_power' },
  ): Promise<void> {
    if (this.mode === 'live-api') {
      if (action.type === 'toggle_door') {
        await this.simulateExcursion(deviceId, 'door_open');
        return;
      }
      if (action.type === 'toggle_power') {
        const current = await fetch(this.resolveUrl(`/api/v1/devices/${deviceId}`)).then(
          (r) => r.json() as Promise<Device>,
        );
        await this.simulateExcursion(deviceId, current.status === 'active' ? 'unit_stopped' : 'recover');
        return;
      }
      await this.simulateExcursion(deviceId, action.delta > 0 ? 'temp_high' : 'recover');
      return;
    }

    const device = this.edgeState.devices.find((d) => d.id === deviceId);
    if (!device) return;

    if (action.type === 'setpoint_delta') {
      device.baselineTemperature = Math.round((device.baselineTemperature + action.delta) * 10) / 10;
      device.temperature = Math.round((device.temperature + action.delta) * 10) / 10;
      this.appendEdgeAudit(
        'update_threshold',
        `device:${device.id}`,
        `Adjusted target setpoint to ${device.baselineTemperature}°C on ${device.name}`,
      );
    } else if (action.type === 'toggle_door') {
      device.doorOpen = !device.doorOpen;
      this.appendEdgeAudit(
        'simulate_excursion',
        `device:${device.id}`,
        `${device.doorOpen ? 'Opened' : 'Closed'} door sensor on ${device.name}`,
      );
    } else if (action.type === 'toggle_power') {
      device.status = device.status === 'active' ? 'inactive' : 'active';
      this.appendEdgeAudit(
        'update_status',
        `device:${device.id}`,
        `Switched ${device.name} compressor state to ${device.status}`,
      );
    }

    device.lastStatusUpdate = new Date().toISOString();
    this.recordEdgeReading(device);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async acknowledgeAlarm(alarmId: number): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl(`/api/v1/alarms/${alarmId}/acknowledge`), {
        method: 'POST',
        headers: this.headers(),
      });
      await this.refreshLive();
      return;
    }

    const alarm = this.edgeState.alarms.find((a) => a.id === alarmId);
    if (!alarm) return;
    alarm.confirmed = true;
    alarm.acknowledgedBy = this.currentUser.name;
    alarm.acknowledgedAt = new Date().toISOString();
    this.appendEdgeAudit('acknowledge_alarm', `alarm:${alarm.id}`, `Acknowledged ${alarm.deviceName}`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async resolveAlarm(alarmId: number, resolutionNote: string): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl(`/api/v1/alarms/${alarmId}/resolve`), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ resolutionNote }),
      });
      await this.refreshLive();
      return;
    }

    const alarm = this.edgeState.alarms.find((a) => a.id === alarmId);
    if (!alarm) return;
    alarm.confirmed = true;
    alarm.resolvedAt = new Date().toISOString();
    alarm.resolutionNote = resolutionNote;
    const device = this.edgeState.devices.find((d) => d.id === alarm.deviceId);
    if (device) {
      device.isAlarmed = this.edgeState.alarms.some(
        (a) => a.deviceId === device.id && !a.resolvedAt && a.id !== alarm.id,
      );
    }
    this.appendEdgeAudit('resolve_alarm', `alarm:${alarm.id}`, `Resolved alert: ${resolutionNote}`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async escalateAlarm(alarmId: number): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl(`/api/v1/alarms/${alarmId}/escalate`), {
        method: 'POST',
        headers: this.headers(),
      });
      await this.refreshLive();
      return;
    }

    const alarm = this.edgeState.alarms.find((a) => a.id === alarmId);
    if (!alarm) return;
    alarm.severity = 'critical';
    alarm.confirmed = true;

    if (!alarm.workOrderId) {
      const woId = ++this.edgeState.nextId;
      const now = new Date().toISOString();
      const wo: WorkOrder = {
        id: woId,
        workOrderNumber: `WO-2026-${woId}`,
        storeId: alarm.storeId,
        storeName: alarm.storeName,
        deviceId: alarm.deviceId,
        deviceName: alarm.deviceName,
        alarmId: alarm.id,
        alarmType: alarm.alarmType,
        priority: 'critical',
        status: 'assigned',
        assignedTo: TECHNICIANS[woId % TECHNICIANS.length],
        autoGenerated: true,
        crmSynced: true,
        resolutionNote: null,
        createdAt: now,
        updatedAt: now,
        resolvedAt: null,
      };
      this.edgeState.workOrders = [wo, ...this.edgeState.workOrders];
      alarm.triggeredWorkOrder = true;
      alarm.workOrderId = wo.id;
    }
    this.appendEdgeAudit('escalate_alarm', `alarm:${alarm.id}`, `Escalated alert to critical`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async createWorkOrder(params: WorkOrderCreateParams): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl('/api/v1/work-orders/automate'), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(params),
      });
      await this.refreshLive();
      return;
    }

    const id = ++this.edgeState.nextId;
    const store = this.edgeState.stores.find((s) => s.id === params.storeId);
    const device = this.edgeState.devices.find((d) => d.id === params.deviceId);
    const now = new Date().toISOString();
    const wo: WorkOrder = {
      id,
      workOrderNumber: `WO-2026-${id}`,
      storeId: params.storeId,
      storeName: store?.name ?? `Store #${params.storeId}`,
      deviceId: params.deviceId,
      deviceName: device?.name ?? `Device #${params.deviceId}`,
      alarmId: params.alarmId ?? null,
      alarmType: params.alarmType,
      priority: params.priority ?? 'medium',
      status: 'open',
      assignedTo: null,
      autoGenerated: params.autoGenerated ?? false,
      crmSynced: true,
      resolutionNote: null,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
    };
    this.edgeState.workOrders = [wo, ...this.edgeState.workOrders];
    this.appendEdgeAudit(
      'create_work_order',
      `work_order:${wo.workOrderNumber}`,
      `Created ${wo.priority} work order for ${wo.deviceName}`,
    );
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async assignWorkOrder(workOrderId: number, assignedTo?: string): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl(`/api/v1/work-orders/${workOrderId}/assign`), {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ assignedTo }),
      });
      await this.refreshLive();
      return;
    }

    const wo = this.edgeState.workOrders.find((w) => w.id === workOrderId);
    if (!wo) return;
    wo.assignedTo = assignedTo || TECHNICIANS[workOrderId % TECHNICIANS.length];
    if (wo.status === 'open') wo.status = 'assigned';
    wo.updatedAt = new Date().toISOString();
    this.appendEdgeAudit('assign_work_order', `work_order:${wo.workOrderNumber}`, `Assigned to ${wo.assignedTo}`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async updateWorkOrderStatus(
    workOrderId: number,
    status: WorkOrderStatus,
    resolutionNote?: string,
  ): Promise<void> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      await fetch(this.resolveUrl(`/api/v1/work-orders/${workOrderId}/status`), {
        method: 'PATCH',
        headers: this.headers(),
        body: JSON.stringify({ status, resolutionNote }),
      });
      await this.refreshLive();
      return;
    }

    const wo = this.edgeState.workOrders.find((w) => w.id === workOrderId);
    if (!wo) return;
    const now = new Date().toISOString();
    wo.status = status;
    wo.updatedAt = now;
    if (resolutionNote) wo.resolutionNote = resolutionNote;
    if (status === 'completed' || status === 'closed') wo.resolvedAt = now;
    this.appendEdgeAudit('update_status', `work_order:${wo.workOrderNumber}`, `Updated status to ${status}`);
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  resetEdgeDemo(): void {
    this.edgeState = createFreshEdgeState();
    saveEdgeState(this.edgeState);
    this.notify(buildSnapshot(this.edgeState));
  }

  async runApiEndpointProbe(endpoint: string): Promise<{ status: number; body: unknown }> {
    if (this.mode === 'live-api') {
      await this.ensureLiveToken();
      const res = await fetch(this.resolveUrl(endpoint), { headers: this.headers() });
      return { status: res.status, body: await res.json() };
    }
    const snap = buildSnapshot(this.edgeState);
    if (endpoint.includes('/health')) {
      return { status: 200, body: { status: 'healthy', mode: 'edge-pwa', metrics: snap.metrics } };
    }
    if (endpoint.includes('/stores')) {
      return { status: 200, body: { count: snap.stores.length, data: snap.stores } };
    }
    if (endpoint.includes('/devices')) {
      return { status: 200, body: { count: snap.devices.length, data: snap.devices } };
    }
    if (endpoint.includes('/alarms')) {
      return { status: 200, body: { count: snap.alarms.length, data: snap.alarms } };
    }
    if (endpoint.includes('/work-orders')) {
      return { status: 200, body: { count: snap.workOrders.length, data: snap.workOrders } };
    }
    return { status: 200, body: snap.auditLogs };
  }
}

export const platformClient = new PlatformClient();
