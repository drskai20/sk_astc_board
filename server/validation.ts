import type {
  AlarmType,
  AlertThresholds,
  DeviceType,
  UnitType,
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

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

export function parsePositiveInt(raw: string | string[] | undefined): number | null {
  const str = Array.isArray(raw) ? raw[0] : raw;
  if (!str || !/^\d+$/.test(str)) return null;
  const val = Number(str);
  return Number.isSafeInteger(val) && val > 0 ? val : null;
}

export function sanitizeText(raw: unknown, maxLen = 160): string {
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

export function validateDeviceCreatePayload(body: unknown): ValidationResult<{
  storeId: number;
  name: string;
  type: DeviceType;
  unitType: UnitType;
  manufacturer: string;
  capacity: number;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const obj = body as Record<string, unknown>;
  const storeId = parsePositiveInt(String(obj.storeId ?? ''));
  const name = sanitizeText(obj.name, 100);
  const type = obj.type as DeviceType;
  const unitType = obj.unitType as UnitType;
  const manufacturer = sanitizeText(obj.manufacturer, 80);
  const capacity = obj.capacity !== undefined ? Number(obj.capacity) : 1000;

  if (!storeId) return { ok: false, error: 'storeId must be a positive integer', field: 'storeId' };
  if (!name || name.length < 2) {
    return { ok: false, error: 'name must be 2–100 characters', field: 'name' };
  }
  if (!DEVICE_TYPES.has(type)) {
    return { ok: false, error: 'type must be refrigerator, display_case, or freezer', field: 'type' };
  }
  if (!UNIT_TYPES.has(unitType)) {
    return { ok: false, error: 'unitType must be full, half, or chiller', field: 'unitType' };
  }
  if (!Number.isFinite(capacity) || capacity <= 0 || capacity > 50000) {
    return { ok: false, error: 'capacity must be between 1 and 50000', field: 'capacity' };
  }

  return {
    ok: true,
    data: { storeId, name, type, unitType, manufacturer, capacity },
  };
}

export function validateThresholdsPayload(
  body: unknown,
  current: AlertThresholds,
): ValidationResult<Partial<AlertThresholds>> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const obj = body as Record<string, unknown>;
  const next: Partial<AlertThresholds> = {};

  for (const key of ['low', 'high', 'criticalLow', 'criticalHigh'] as const) {
    if (obj[key] !== undefined) {
      const val = Number(obj[key]);
      if (!Number.isFinite(val) || val < -60 || val > 80) {
        return { ok: false, error: `${key} must be between -60 and 80 °C`, field: key };
      }
      next[key] = Math.round(val * 100) / 100;
    }
  }

  const merged: AlertThresholds = { ...current, ...next };
  if (merged.criticalLow > merged.low || merged.low >= merged.high || merged.high > merged.criticalHigh) {
    return {
      ok: false,
      error: 'Thresholds must satisfy criticalLow <= low < high <= criticalHigh',
    };
  }

  return { ok: true, data: next };
}

export function validateScenario(
  raw: unknown,
): ValidationResult<'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover'> {
  const scenario = typeof raw === 'string' ? raw : 'temp_high';
  if (!SCENARIOS.has(scenario)) {
    return { ok: false, error: 'Invalid simulation scenario', field: 'scenario' };
  }
  return {
    ok: true,
    data: scenario as 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
  };
}

export function validateWorkOrderCreatePayload(body: unknown): ValidationResult<{
  storeId: number;
  deviceId: number;
  alarmType: AlarmType;
  priority: WorkOrderPriority;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const obj = body as Record<string, unknown>;
  const storeId = parsePositiveInt(String(obj.storeId ?? ''));
  const deviceId = parsePositiveInt(String(obj.deviceId ?? ''));
  const alarmType = obj.alarmType as AlarmType;
  const priority = (obj.priority || 'medium') as WorkOrderPriority;

  if (!storeId) return { ok: false, error: 'Invalid storeId', field: 'storeId' };
  if (!deviceId) return { ok: false, error: 'Invalid deviceId', field: 'deviceId' };
  if (!ALARM_TYPES.has(alarmType)) {
    return { ok: false, error: 'Invalid alarmType', field: 'alarmType' };
  }
  if (!PRIORITIES.has(priority)) {
    return { ok: false, error: 'Invalid priority', field: 'priority' };
  }
  return { ok: true, data: { storeId, deviceId, alarmType, priority } };
}

export function validateWorkOrderStatusPayload(body: unknown): ValidationResult<{
  status: WorkOrderStatus;
  resolutionNote?: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object' };
  }
  const obj = body as Record<string, unknown>;
  const status = obj.status as WorkOrderStatus;
  if (!WORK_ORDER_STATUSES.has(status)) {
    return { ok: false, error: 'Invalid work order status', field: 'status' };
  }
  const resolutionNote = obj.resolutionNote ? sanitizeText(obj.resolutionNote, 240) : undefined;
  return { ok: true, data: { status, resolutionNote } };
}
