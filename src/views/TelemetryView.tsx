import React, { useState } from 'react';
import { Activity, Cpu, DoorOpen, Flame, PowerOff, RotateCcw, Snowflake } from 'lucide-react';
import { TemperatureChart } from '../components/TemperatureChart';
import { calculateAnomalyScore } from '../shared/anomaly';
import type { DashboardSnapshot } from '../shared/types';

interface TelemetryViewProps {
  snapshot: DashboardSnapshot;
  onSimulate: (
    deviceId: number,
    scenario: 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
  ) => Promise<void>;
}

export const TelemetryView: React.FC<TelemetryViewProps> = ({ snapshot, onSimulate }) => {
  const [selectedDeviceId, setSelectedDeviceId] = useState<number>(
    snapshot.devices[0]?.id ?? 101,
  );
  const [busyScenario, setBusyScenario] = useState<string | null>(null);

  const selectedDevice =
    snapshot.devices.find((d) => d.id === selectedDeviceId) ?? snapshot.devices[0];
  const readings = selectedDevice ? snapshot.historyByDevice[selectedDevice.id] ?? [] : [];
  const anomaly = selectedDevice
    ? calculateAnomalyScore(
        selectedDevice.temperature,
        selectedDevice.baselineTemperature,
        selectedDevice.thresholds,
        readings,
      )
    : null;

  const trigger = async (
    scenario: 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
  ) => {
    if (!selectedDevice) return;
    setBusyScenario(scenario);
    try {
      await onSimulate(selectedDevice.id, scenario);
    } finally {
      setBusyScenario(null);
    }
  };

  if (!selectedDevice || !anomaly) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Real-Time Telemetry & AI Anomaly Engine</h2>
          <p className="text-sm text-slate-400">
            Live temperature curves, baseline deviation scoring, and interactive fault injection simulator.
          </p>
        </div>

        <select
          value={selectedDevice.id}
          onChange={(e) => setSelectedDeviceId(Number(e.target.value))}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
        >
          {snapshot.devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.temperature.toFixed(1)}°C)
            </option>
          ))}
        </select>
      </div>

      {/* Top Metrics for Selected Device */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400">Current Sensor Reading</div>
          <div className="mt-1 text-3xl font-bold text-cyan-300">
            {selectedDevice.temperature.toFixed(2)}°C
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Baseline {selectedDevice.baselineTemperature}°C • RH {selectedDevice.humidity}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>AI Anomaly Score</span>
            <Cpu className="h-4 w-4 text-cyan-400" />
          </div>
          <div
            className={`mt-1 text-3xl font-bold ${
              anomaly.deviationScore >= 60
                ? 'text-rose-400'
                : anomaly.deviationScore >= 30
                  ? 'text-amber-300'
                  : 'text-emerald-400'
            }`}
          >
            {anomaly.deviationScore}%
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Confidence: {anomaly.confidenceScore}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Unit State</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1 text-xl font-bold text-white uppercase">
            {selectedDevice.status}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Door sensor: {selectedDevice.doorOpen ? 'OPEN (Alert)' : 'Closed'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400">AI Diagnostic Summary</div>
          <div className="mt-1 text-sm font-medium text-slate-100">{anomaly.reason}</div>
          <div className="mt-1 text-xs text-slate-400">
            Thresholds: {selectedDevice.thresholds.low}°C to {selectedDevice.thresholds.high}°C
          </div>
        </div>
      </div>

      {/* Live SVG Chart */}
      <TemperatureChart
        readings={readings}
        baseline={selectedDevice.baselineTemperature}
        thresholds={selectedDevice.thresholds}
      />

      {/* Interactive Excursion Simulator */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-white">
            Interactive Fault & Excursion Simulator
          </h3>
          <p className="text-xs text-slate-400">
            Trigger a simulated IoT fault on <strong>{selectedDevice.name}</strong> to watch the anomaly detector fire an alarm, auto-create a CRM-synced work order, and log the audit event.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busyScenario !== null}
            onClick={() => trigger('temp_high')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
          >
            <Flame className="h-3.5 w-3.5" />
            Trigger High Temp Excursion
          </button>

          <button
            type="button"
            disabled={busyScenario !== null}
            onClick={() => trigger('temp_low')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/25 disabled:opacity-50"
          >
            <Snowflake className="h-3.5 w-3.5" />
            Trigger Over-Freeze Fault
          </button>

          <button
            type="button"
            disabled={busyScenario !== null}
            onClick={() => trigger('door_open')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            Simulate Door Left Open
          </button>

          <button
            type="button"
            disabled={busyScenario !== null}
            onClick={() => trigger('unit_stopped')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/15 px-3.5 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 disabled:opacity-50"
          >
            <PowerOff className="h-3.5 w-3.5" />
            Simulate Unit Offline
          </button>

          <button
            type="button"
            disabled={busyScenario !== null}
            onClick={() => trigger('recover')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore Nominal State
          </button>
        </div>
      </div>
    </div>
  );
};
