import type {
  AlarmSeverity,
  AlarmType,
  AlertThresholds,
  AnomalyScore,
  Device,
  TemperatureReading,
  WorkOrderPriority,
} from './types.js';

export function getDefaultThresholds(type: Device['type']): AlertThresholds {
  if (type === 'freezer') {
    return {
      low: -24.0,
      high: -14.0,
      criticalLow: -28.0,
      criticalHigh: -10.0,
    };
  }
  if (type === 'display_case') {
    return {
      low: 0.5,
      high: 6.0,
      criticalLow: -1.5,
      criticalHigh: 9.0,
    };
  }
  return {
    low: 0.0,
    high: 5.0,
    criticalLow: -2.5,
    criticalHigh: 8.5,
  };
}

export function calculateAnomalyScore(
  temperature: number,
  baselineTemperature: number,
  thresholds: AlertThresholds,
  recentReadings: TemperatureReading[] = [],
): AnomalyScore {
  const delta = Math.abs(temperature - baselineTemperature);
  const baseDeviation = Math.min(Math.round((delta / 0.12) * 10) / 10, 100);

  // Check trend slope from recent readings for predictive maintenance confidence
  let slopeBonus = 0;
  if (recentReadings.length >= 3) {
    const tail = recentReadings.slice(-3);
    const drift = Math.abs(tail[tail.length - 1].temperature - tail[0].temperature);
    slopeBonus = Math.min(drift * 6, 20);
  }

  const deviationScore = Math.min(Math.round((baseDeviation + slopeBonus) * 10) / 10, 100);

  let severity: AnomalyScore['severity'] = 'normal';
  let reason = 'Operating within nominal cold-chain envelope';

  if (temperature >= thresholds.criticalHigh || temperature <= thresholds.criticalLow) {
    severity = 'critical';
    reason =
      temperature >= thresholds.criticalHigh
        ? `Critical high excursion (${temperature.toFixed(1)}°C ≥ ${thresholds.criticalHigh}°C)`
        : `Critical low excursion (${temperature.toFixed(1)}°C ≤ ${thresholds.criticalLow}°C)`;
  } else if (temperature >= thresholds.high || temperature <= thresholds.low) {
    severity = 'warning';
    reason =
      temperature >= thresholds.high
        ? `High temperature warning (${temperature.toFixed(1)}°C ≥ ${thresholds.high}°C)`
        : `Low temperature warning (${temperature.toFixed(1)}°C ≤ ${thresholds.low}°C)`;
  } else if (deviationScore >= 45) {
    severity = 'info';
    reason = `Thermal drift detected (${delta.toFixed(1)}°C from ${baselineTemperature.toFixed(1)}°C baseline)`;
  }

  const isAnomaly = severity !== 'normal' || deviationScore >= 55;
  const confidenceScore = Math.min(99, Math.round(72 + Math.min(recentReadings.length, 15) * 1.5 + slopeBonus * 0.25));

  return {
    currentTemperature: Math.round(temperature * 100) / 100,
    baselineTemperature,
    deviationScore,
    isAnomaly,
    confidenceScore,
    severity,
    reason,
  };
}

export function evaluateAlarmTrigger(
  device: Device,
  recentReadings: TemperatureReading[] = [],
): {
  shouldTrigger: boolean;
  alarmType: AlarmType;
  severity: AlarmSeverity;
  threshold: number;
  message: string;
} | null {
  if (device.status === 'inactive') {
    return {
      shouldTrigger: true,
      alarmType: 'unit_stopped',
      severity: 'critical',
      threshold: 0,
      message: `${device.name} stopped telemetry heartbeat (unit offline)`,
    };
  }

  if (device.doorOpen) {
    return {
      shouldTrigger: true,
      alarmType: 'door_open',
      severity: 'warning',
      threshold: 1,
      message: `${device.name} door open beyond safety dwell threshold`,
    };
  }

  const { thresholds, temperature } = device;

  if (temperature >= thresholds.criticalHigh) {
    return {
      shouldTrigger: true,
      alarmType: 'temp_high',
      severity: 'critical',
      threshold: thresholds.criticalHigh,
      message: `CRITICAL: ${device.name} reached ${temperature.toFixed(1)}°C (limit ${thresholds.criticalHigh}°C)`,
    };
  }

  if (temperature <= thresholds.criticalLow) {
    return {
      shouldTrigger: true,
      alarmType: 'temp_low',
      severity: 'critical',
      threshold: thresholds.criticalLow,
      message: `CRITICAL: ${device.name} dropped to ${temperature.toFixed(1)}°C (limit ${thresholds.criticalLow}°C)`,
    };
  }

  if (temperature >= thresholds.high) {
    return {
      shouldTrigger: true,
      alarmType: 'temp_high',
      severity: 'warning',
      threshold: thresholds.high,
      message: `Warning: ${device.name} temperature elevated at ${temperature.toFixed(1)}°C (threshold ${thresholds.high}°C)`,
    };
  }

  if (temperature <= thresholds.low) {
    return {
      shouldTrigger: true,
      alarmType: 'temp_low',
      severity: 'warning',
      threshold: thresholds.low,
      message: `Warning: ${device.name} temperature low at ${temperature.toFixed(1)}°C (threshold ${thresholds.low}°C)`,
    };
  }

  const anomaly = calculateAnomalyScore(
    temperature,
    device.baselineTemperature,
    thresholds,
    recentReadings,
  );

  if (anomaly.isAnomaly && anomaly.severity === 'info') {
    return {
      shouldTrigger: false,
      alarmType: 'temp_high',
      severity: 'info',
      threshold: thresholds.high,
      message: anomaly.reason,
    };
  }

  return null;
}

export function evaluateWorkOrderRule(
  alarmType: AlarmType,
  severity: AlarmSeverity,
): {
  shouldTrigger: boolean;
  priority: WorkOrderPriority;
  autoAssign: boolean;
} {
  if (severity === 'critical' || alarmType === 'unit_stopped' || alarmType === 'power_loss') {
    return {
      shouldTrigger: true,
      priority: 'critical',
      autoAssign: true,
    };
  }
  if (alarmType === 'temp_high' || alarmType === 'temp_low') {
    return {
      shouldTrigger: severity === 'warning',
      priority: 'high',
      autoAssign: true,
    };
  }
  return {
    shouldTrigger: false,
    priority: 'medium',
    autoAssign: false,
  };
}
