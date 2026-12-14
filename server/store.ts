import fs from 'node:fs';
import path from 'node:path';
import {
  calculateAnomalyScore,
  evaluateAlarmTrigger,
  evaluateWorkOrderRule,
  getDefaultThresholds,
} from '../src/shared/anomaly.js';
import {
  createSeedAlarms,
  createSeedAuditLogs,
  createSeedDevices,
  createSeedHistory,
  createSeedStores,
  createSeedWorkOrders,
  TECHNICIANS,
} from '../src/shared/seedData.js';
import type {
  Alarm,
  AlarmType,
  AlertThresholds,
  AuditLogEntry,
  DashboardSnapshot,
  Device,
  Store,
  TemperatureReading,
  UserProfile,
  WorkOrder,
  WorkOrderCreateParams,
  WorkOrderStatus,
} from '../src/shared/types.js';

interface PersistedState {
  stores: Store[];
  devices: Device[];
  alarms: Alarm[];
  workOrders: WorkOrder[];
  auditLogs: AuditLogEntry[];
  historyByDevice: Record<number, TemperatureReading[]>;
  nextId: number;
}

export class MonitoringStore {
  private state: PersistedState;
  private readonly persistPath: string | null;
  private listeners = new Set<(event: { type: string; payload: unknown }) => void>();

  constructor(options?: { persistPath?: string | null }) {
    this.persistPath =
      options && 'persistPath' in options
        ? (options.persistPath ?? null)
        : process.env.DISABLE_DISK_STORE === 'true'
          ? null
          : path.resolve(process.cwd(), 'data', 'store-state.json');

    this.state = this.loadInitialState();
  }

  private loadInitialState(): PersistedState {
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed.stores && parsed.devices && parsed.alarms && parsed.workOrders) {
          return parsed;
        }
      } catch {
        // Fall back to fresh seed data if disk state is corrupted
      }
    }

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

  private save(): void {
    if (!this.persistPath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore write errors in read-only containers
    }
  }

  subscribe(listener: (event: { type: string; payload: unknown }) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(type: string, payload: unknown): void {
    for (const listener of this.listeners) {
      listener({ type, payload });
    }
  }

  private appendAudit(
    user: Pick<UserProfile, 'id' | 'email' | 'role'>,
    action: AuditLogEntry['action'],
    resource: string,
    details: string,
  ): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: ++this.state.nextId,
      userId: user.id,
      userEmail: user.email,
      role: user.role,
      action,
      resource,
      details,
      timestamp: new Date().toISOString(),
    };
    this.state.auditLogs = [entry, ...this.state.auditLogs].slice(0, 200);
    return entry;
  }

  getSnapshot(): DashboardSnapshot {
    const activeStores = this.state.stores.filter((s) => s.open).length;
    const onlineDevices = this.state.devices.filter((d) => d.status === 'active').length;
    const unresolvedAlarms = this.state.alarms.filter((a) => !a.resolvedAt);
    const criticalAlarms = unresolvedAlarms.filter((a) => a.severity === 'critical').length;
    const openWorkOrders = this.state.workOrders.filter(
      (wo) => wo.status !== 'completed' && wo.status !== 'closed',
    ).length;

    const avgCompliance =
      this.state.stores.reduce((sum, s) => sum + s.complianceScore, 0) /
      Math.max(1, this.state.stores.length);

    return {
      stores: this.state.stores,
      devices: this.state.devices,
      alarms: this.state.alarms,
      workOrders: this.state.workOrders,
      auditLogs: this.state.auditLogs,
      historyByDevice: this.state.historyByDevice,
      metrics: {
        totalManagedLocations: 2500 + this.state.stores.length,
        activeStores,
        totalDevices: this.state.devices.length,
        onlineDevices,
        activeAlarms: unresolvedAlarms.length,
        criticalAlarms,
        openWorkOrders,
        complianceRate: Math.round(avgCompliance * 10) / 10,
        averageMttrHours: 2.4,
        crmSyncedCount: this.state.workOrders.filter((wo) => wo.crmSynced).length,
      },
    };
  }

  getStores(): Store[] {
    return this.state.stores;
  }

  getStoreById(id: number): Store | undefined {
    return this.state.stores.find((s) => s.id === id);
  }

  getDevices(filter?: { storeId?: number; type?: string; status?: string }): Device[] {
    return this.state.devices.filter((device) => {
      if (filter?.storeId && device.storeId !== filter.storeId) return false;
      if (filter?.type && device.type !== filter.type) return false;
      if (filter?.status && device.status !== filter.status) return false;
      return true;
    });
  }

  getDeviceById(id: number): Device | undefined {
    return this.state.devices.find((d) => d.id === id);
  }

  registerDevice(
    input: {
      storeId: number;
      name: string;
      type: Device['type'];
      unitType: Device['unitType'];
      manufacturer?: string;
      capacity?: number;
    },
    actor: UserProfile,
  ): Device {
    const id = ++this.state.nextId;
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
      capacity: input.capacity ?? 1000,
      manufacturer: input.manufacturer || 'Altimetrik ColdTech',
      serialNumber: `SK-${input.type.slice(0, 3).toUpperCase()}-${id}`,
      lastStatusUpdate: new Date().toISOString(),
      thresholds: getDefaultThresholds(input.type),
    };
    this.state.devices.push(device);
    this.state.historyByDevice[id] = createSeedHistory([device])[id];
    this.appendAudit(actor, 'view_device', `device:${id}`, `Registered new unit "${device.name}"`);
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return device;
  }

  getTemperatureHistory(deviceId: number): {
    deviceId: number;
    readings: TemperatureReading[];
    statistics: { averageTemp: number; maxTemp: number; minTemp: number };
  } {
    const readings = this.state.historyByDevice[deviceId] ?? [];
    if (readings.length === 0) {
      return {
        deviceId,
        readings: [],
        statistics: { averageTemp: 0, maxTemp: 0, minTemp: 0 },
      };
    }
    const temps = readings.map((r) => r.temperature);
    const avg = temps.reduce((a, b) => a + b, 0) / temps.length;
    return {
      deviceId,
      readings,
      statistics: {
        averageTemp: Math.round(avg * 100) / 100,
        maxTemp: Math.max(...temps),
        minTemp: Math.min(...temps),
      },
    };
  }

  getAlarms(filter?: { storeId?: number; unresolvedOnly?: boolean }): Alarm[] {
    return this.state.alarms.filter((alarm) => {
      if (filter?.storeId && alarm.storeId !== filter.storeId) return false;
      if (filter?.unresolvedOnly && alarm.resolvedAt) return false;
      return true;
    });
  }

  getWorkOrders(filter?: { status?: string; storeId?: number }): WorkOrder[] {
    return this.state.workOrders.filter((wo) => {
      if (filter?.status && filter.status !== 'all' && wo.status !== filter.status) return false;
      if (filter?.storeId && wo.storeId !== filter.storeId) return false;
      return true;
    });
  }

  acknowledgeAlarm(alarmId: number, actor: UserProfile): Alarm | null {
    const alarm = this.state.alarms.find((a) => a.id === alarmId);
    if (!alarm) return null;

    alarm.confirmed = true;
    alarm.acknowledgedBy = actor.name;
    alarm.acknowledgedAt = new Date().toISOString();

    this.appendAudit(
      actor,
      'acknowledge_alarm',
      `alarm:${alarm.id}`,
      `Acknowledged ${alarm.severity} alert on ${alarm.deviceName}`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return alarm;
  }

  resolveAlarm(alarmId: number, resolutionNote: string, actor: UserProfile): Alarm | null {
    const alarm = this.state.alarms.find((a) => a.id === alarmId);
    if (!alarm) return null;

    alarm.confirmed = true;
    alarm.resolvedAt = new Date().toISOString();
    alarm.resolutionNote = resolutionNote || 'Resolved by operations team';

    const device = this.state.devices.find((d) => d.id === alarm.deviceId);
    if (device) {
      const stillOpen = this.state.alarms.some(
        (a) => a.deviceId === device.id && !a.resolvedAt && a.id !== alarm.id,
      );
      device.isAlarmed = stillOpen;
    }

    this.appendAudit(
      actor,
      'resolve_alarm',
      `alarm:${alarm.id}`,
      `Resolved alert on ${alarm.deviceName}: ${alarm.resolutionNote}`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return alarm;
  }

  escalateAlarm(alarmId: number, actor: UserProfile): { alarm: Alarm; workOrder: WorkOrder } | null {
    const alarm = this.state.alarms.find((a) => a.id === alarmId);
    if (!alarm) return null;

    alarm.severity = 'critical';
    alarm.confirmed = true;

    let workOrder = alarm.workOrderId
      ? this.state.workOrders.find((wo) => wo.id === alarm.workOrderId)
      : undefined;

    if (!workOrder) {
      workOrder = this.createWorkOrder(
        {
          storeId: alarm.storeId,
          deviceId: alarm.deviceId,
          alarmType: alarm.alarmType,
          priority: 'critical',
          alarmId: alarm.id,
          autoGenerated: true,
        },
        actor,
      );
      alarm.triggeredWorkOrder = true;
      alarm.workOrderId = workOrder.id;
    } else {
      workOrder.priority = 'critical';
      workOrder.updatedAt = new Date().toISOString();
    }

    this.appendAudit(
      actor,
      'escalate_alarm',
      `alarm:${alarm.id}`,
      `Escalated to critical & linked Work Order ${workOrder.workOrderNumber}`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return { alarm, workOrder };
  }

  createWorkOrder(params: WorkOrderCreateParams, actor: UserProfile): WorkOrder {
    const id = ++this.state.nextId;
    const store = this.state.stores.find((s) => s.id === params.storeId);
    const device = this.state.devices.find((d) => d.id === params.deviceId);
    const now = new Date().toISOString();
    const autoTech =
      params.priority === 'critical'
        ? TECHNICIANS[id % TECHNICIANS.length]
        : null;

    const workOrder: WorkOrder = {
      id,
      workOrderNumber: `WO-2026-${id}`,
      storeId: params.storeId,
      storeName: store?.name ?? `Store #${params.storeId}`,
      deviceId: params.deviceId,
      deviceName: device?.name ?? `Device #${params.deviceId}`,
      alarmId: params.alarmId ?? null,
      alarmType: params.alarmType,
      priority: params.priority ?? 'medium',
      status: autoTech ? 'assigned' : 'open',
      assignedTo: autoTech,
      autoGenerated: params.autoGenerated ?? false,
      crmSynced: true,
      resolutionNote: null,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
    };

    this.state.workOrders = [workOrder, ...this.state.workOrders];
    this.appendAudit(
      actor,
      'create_work_order',
      `work_order:${workOrder.workOrderNumber}`,
      `Created ${workOrder.priority} work order for ${workOrder.deviceName} (${workOrder.autoGenerated ? 'auto' : 'manual'})`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return workOrder;
  }

  assignWorkOrder(
    workOrderId: number,
    assignee: string | undefined,
    actor: UserProfile,
  ): WorkOrder | null {
    const wo = this.state.workOrders.find((w) => w.id === workOrderId);
    if (!wo) return null;

    const chosen = assignee || TECHNICIANS[workOrderId % TECHNICIANS.length];
    wo.assignedTo = chosen;
    if (wo.status === 'open') {
      wo.status = 'assigned';
    }
    wo.updatedAt = new Date().toISOString();

    this.appendAudit(
      actor,
      'assign_work_order',
      `work_order:${wo.workOrderNumber}`,
      `Assigned ${wo.workOrderNumber} to ${chosen}`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return wo;
  }

  updateWorkOrderStatus(
    workOrderId: number,
    status: WorkOrderStatus,
    resolutionNote: string | undefined,
    actor: UserProfile,
  ): WorkOrder | null {
    const wo = this.state.workOrders.find((w) => w.id === workOrderId);
    if (!wo) return null;

    const now = new Date().toISOString();
    wo.status = status;
    wo.updatedAt = now;
    if (resolutionNote) {
      wo.resolutionNote = resolutionNote;
    }
    if (status === 'completed' || status === 'closed') {
      wo.resolvedAt = now;
    }

    this.appendAudit(
      actor,
      'update_status',
      `work_order:${wo.workOrderNumber}`,
      `Transitioned ${wo.workOrderNumber} to ${status}`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return wo;
  }

  updateDeviceThresholds(
    deviceId: number,
    thresholds: Partial<AlertThresholds>,
    actor: UserProfile,
  ): Device | null {
    const device = this.state.devices.find((d) => d.id === deviceId);
    if (!device) return null;

    device.thresholds = { ...device.thresholds, ...thresholds };
    device.lastStatusUpdate = new Date().toISOString();

    this.appendAudit(
      actor,
      'update_threshold',
      `device:${device.id}`,
      `Updated thresholds for ${device.name}: low=${device.thresholds.low}°C, high=${device.thresholds.high}°C`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return device;
  }

  simulateExcursion(
    deviceId: number,
    scenario: 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
    actor: UserProfile,
  ): { device: Device; alarm: Alarm | null; workOrder: WorkOrder | null } | null {
    const device = this.state.devices.find((d) => d.id === deviceId);
    if (!device) return null;

    if (scenario === 'recover') {
      device.temperature = device.baselineTemperature;
      device.doorOpen = false;
      device.status = 'active';
      device.isAlarmed = false;
      for (const alarm of this.state.alarms) {
        if (alarm.deviceId === device.id && !alarm.resolvedAt) {
          alarm.resolvedAt = new Date().toISOString();
          alarm.resolutionNote = 'Unit stabilized back to nominal baseline';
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
    const result = this.recordReadingAndEvaluate(device, actor);
    this.appendAudit(
      actor,
      'simulate_excursion',
      `device:${device.id}`,
      `Scenario "${scenario}" applied to ${device.name} (${device.temperature}°C)`,
    );
    this.save();
    this.emit('snapshot.update', this.getSnapshot());
    return { device, ...result };
  }

  private recordReadingAndEvaluate(
    device: Device,
    actor: UserProfile,
  ): { alarm: Alarm | null; workOrder: WorkOrder | null } {
    const recent = this.state.historyByDevice[device.id] ?? [];
    const anomaly = calculateAnomalyScore(
      device.temperature,
      device.baselineTemperature,
      device.thresholds,
      recent,
    );

    const reading: TemperatureReading = {
      timestamp: new Date().toISOString(),
      temperature: device.temperature,
      humidity: device.humidity,
      deviceId: device.id,
      anomalyScore: anomaly.deviationScore,
    };

    this.state.historyByDevice[device.id] = [...recent, reading].slice(-36);

    const trigger = evaluateAlarmTrigger(device, this.state.historyByDevice[device.id]);
    if (!trigger || !trigger.shouldTrigger) {
      return { alarm: null, workOrder: null };
    }

    device.isAlarmed = true;
    const existingOpen = this.state.alarms.find(
      (a) => a.deviceId === device.id && !a.resolvedAt && a.alarmType === trigger.alarmType,
    );

    if (existingOpen) {
      existingOpen.value = device.temperature;
      existingOpen.severity = trigger.severity;
      existingOpen.message = trigger.message;
      return { alarm: existingOpen, workOrder: null };
    }

    const store = this.state.stores.find((s) => s.id === device.storeId);
    const alarmId = ++this.state.nextId;
    const rule = evaluateWorkOrderRule(trigger.alarmType, trigger.severity);

    let workOrder: WorkOrder | null = null;
    if (rule.shouldTrigger) {
      workOrder = this.createWorkOrder(
        {
          storeId: device.storeId,
          deviceId: device.id,
          alarmType: trigger.alarmType as AlarmType,
          priority: rule.priority,
          alarmId,
          autoGenerated: true,
        },
        actor,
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
      triggeredWorkOrder: Boolean(workOrder),
      workOrderId: workOrder?.id ?? null,
      createdAt: new Date().toISOString(),
    };

    this.state.alarms = [alarm, ...this.state.alarms];
    return { alarm, workOrder };
  }

  tickTelemetry(): DashboardSnapshot {
    const systemActor: UserProfile = {
      id: 0,
      email: 'telemetry-engine@sk-astc.io',
      name: 'Automated Telemetry Engine',
      role: 'admin',
      department: 'IoT Ingestion',
    };

    for (const device of this.state.devices) {
      if (device.status === 'active') {
        const pullToBaseline = (device.baselineTemperature - device.temperature) * 0.08;
        const jitter = (Math.random() - 0.5) * 0.35;
        device.temperature = Math.round((device.temperature + pullToBaseline + jitter) * 100) / 100;
        device.humidity = Math.max(
          42,
          Math.min(82, Math.round(device.humidity + (Math.random() - 0.5) * 2)),
        );
        device.lastStatusUpdate = new Date().toISOString();
      }
      this.recordReadingAndEvaluate(device, systemActor);
    }

    this.save();
    const snapshot = this.getSnapshot();
    this.emit('temperature.update', snapshot);
    return snapshot;
  }

  getAuditLogs(): AuditLogEntry[] {
    return this.state.auditLogs;
  }
}
