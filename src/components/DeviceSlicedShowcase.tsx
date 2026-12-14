import React, { useEffect, useState } from 'react';
import {
  Cpu,
  DoorOpen,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  RotateCcw,
  Thermometer,
} from 'lucide-react';
import { calculateAnomalyScore } from '../shared/anomaly';
import type { Device, TemperatureReading } from '../shared/types';

interface DeviceSlicedShowcaseProps {
  device: Device;
  readings: TemperatureReading[];
  onControlDevice: (
    deviceId: number,
    action: { type: 'setpoint_delta'; delta: number } | { type: 'toggle_door' } | { type: 'toggle_power' },
  ) => Promise<void>;
  onSimulateDevice: (
    deviceId: number,
    scenario: 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
  ) => Promise<void>;
}

type SliceId = 'compressor' | 'chamber' | 'door' | 'gateway';

interface ControlSlice {
  id: SliceId;
  code: string;
  title: string;
  where: string;
  how: string;
  controlWay: string;
  pinClass: string;
}

const SLICES: ControlSlice[] = [
  {
    id: 'compressor',
    code: 'UNIT 01',
    title: 'Top Compressor & Condenser',
    where: 'Upper deck refrigeration manifold',
    how: 'Modulates inverter RPM & suction pressure against target setpoint',
    controlWay: 'Adjust Setpoint (-0.5°C / +0.5°C) or Stop/Start Compressor',
    pinClass: 'top-[13%] left-[50%] -translate-x-1/2',
  },
  {
    id: 'chamber',
    code: 'UNIT 02',
    title: 'Glass-Door Thermal Chamber',
    where: 'Dual-zone evaporator airflow cavity',
    how: 'RTD probes sample internal °C & RH% every 5s to score thermal drift',
    controlWay: 'Monitor Live Temp vs Baseline & AI Anomaly Deviation',
    pinClass: 'top-[42%] left-[38%] -translate-x-1/2',
  },
  {
    id: 'door',
    code: 'UNIT 03',
    title: 'Magnetic Door-Seal Sensor',
    where: 'Right perimeter frame reed contact',
    how: 'Detects gasket leaks & open-door dwell time before warming occurs',
    controlWay: 'Toggle Door Seal Test to verify instant warning alerts',
    pinClass: 'top-[54%] left-[72%] -translate-x-1/2',
  },
  {
    id: 'gateway',
    code: 'UNIT 04',
    title: 'Edge IoT & Defrost Controller',
    where: 'Lower front microprocessor bay',
    how: 'Pushes WebSocket/SSE telemetry & triggers CRM auto-work-orders',
    controlWay: 'Run Spike Excursion Test or Stabilize unit to nominal',
    pinClass: 'top-[82%] left-[50%] -translate-x-1/2',
  },
];

export const DeviceSlicedShowcase: React.FC<DeviceSlicedShowcaseProps> = ({
  device,
  readings,
  onControlDevice,
  onSimulateDevice,
}) => {
  const [activeSlice, setActiveSlice] = useState<SliceId>('compressor');
  const [gifLoop, setGifLoop] = useState(true);

  useEffect(() => {
    if (!gifLoop) return;
    const timer = window.setInterval(() => {
      setActiveSlice((prev) => {
        const idx = SLICES.findIndex((s) => s.id === prev);
        return SLICES[(idx + 1) % SLICES.length].id;
      });
    }, 3200);
    return () => window.clearInterval(timer);
  }, [gifLoop]);

  const currentSlice = SLICES.find((s) => s.id === activeSlice) ?? SLICES[0];
  const anomaly = calculateAnomalyScore(
    device.temperature,
    device.baselineTemperature,
    device.thresholds,
    readings,
  );

  return (
    <div className="space-y-3">
      {/* 3D Animated Real Device Image with Sliced Control Pins */}
      <div
        className="preserve-dark relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-slate-950 p-3 shadow-2xl shadow-cyan-500/15"
        style={{ perspective: '1100px' }}
      >
        <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-cyan-300 backdrop-blur-md">
            <Cpu className="h-3.5 w-3.5" />
            Sliced Hardware Control • {currentSlice.code}
          </span>
          <button
            type="button"
            onClick={() => setGifLoop((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-medium text-slate-200 hover:border-cyan-400/50"
          >
            {gifLoop ? <Pause className="h-3 w-3 text-cyan-300" /> : <Play className="h-3 w-3 text-emerald-300" />}
            {gifLoop ? '3D Loop ON' : '3D Loop Paused'}
          </button>
        </div>

        {/* Real Hardware Visual in 3D Perspective Motion Loop */}
        <div
          className={`relative mx-auto h-[270px] w-full overflow-hidden rounded-xl border border-white/10 bg-slate-950 sm:h-[300px] ${
            gifLoop ? 'animate-device-3d' : ''
          }`}
        >
          <img
            src="./images/smart-chiller.jpg"
            alt={device.name}
            className="h-full w-full object-cover opacity-90"
          />

          {/* Subtle laser scan sweep */}
          <div className="animate-scan-sweep pointer-events-none absolute right-0 left-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee]" />

          {/* Sliced Horizontal Zone Dividers */}
          <div className="pointer-events-none absolute inset-x-0 top-[26%] border-t border-dashed border-cyan-400/35" />
          <div className="pointer-events-none absolute inset-x-0 top-[68%] border-t border-dashed border-cyan-400/35" />

          {/* Interactive Sliced Control Unit Hotspots */}
          {SLICES.map((slice) => {
            const isSelected = slice.id === activeSlice;
            return (
              <button
                key={slice.id}
                type="button"
                onClick={() => {
                  setGifLoop(false);
                  setActiveSlice(slice.id);
                }}
                className={`absolute ${slice.pinClass} flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold shadow-lg backdrop-blur-md transition ${
                  isSelected
                    ? 'scale-110 border-amber-300 bg-cyan-500 text-slate-950 shadow-cyan-500/40'
                    : 'border-cyan-400/50 bg-slate-950/80 text-cyan-200 hover:scale-105 hover:border-cyan-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isSelected ? 'bg-slate-950 animate-ping' : 'bg-cyan-400'
                  }`}
                />
                <span>{slice.code}</span>
              </button>
            );
          })}

          {/* Live Readout HUD */}
          <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 text-[11px] text-slate-200 backdrop-blur-md">
            <span className="font-semibold text-white">{device.name}</span>
            <span className="font-mono text-cyan-300">
              {device.temperature.toFixed(1)}°C • Set {device.baselineTemperature.toFixed(1)}°C •{' '}
              {device.doorOpen ? 'DOOR OPEN' : 'SEALED'} • {device.status.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Where / How / Control Way Inspector + Live Slice Controls */}
      <div className="glass-card space-y-3 p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-cyan-400">
              {currentSlice.code} — {currentSlice.title}
            </div>
            <div className="mt-0.5 text-slate-300">
              <strong>Where:</strong> {currentSlice.where}
            </div>
            <div className="text-slate-300">
              <strong>How:</strong> {currentSlice.how}
            </div>
            <div className="text-slate-400">
              <strong>Control Way:</strong> {currentSlice.controlWay}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-right">
            <div className="text-[10px] text-slate-400">AI Anomaly</div>
            <div
              className={`text-base font-bold ${
                anomaly.deviationScore >= 50 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {anomaly.deviationScore}%
            </div>
          </div>
        </div>

        {/* Slice Selector Pills */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {SLICES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setGifLoop(false);
                setActiveSlice(s.id);
              }}
              className={
                s.id === activeSlice
                  ? 'btn-solid-cyan py-1.5 text-[11px]'
                  : 'btn-glass-sm py-1.5 text-[11px]'
              }
            >
              <Thermometer className="h-3 w-3" />
              {s.code}
            </button>
          ))}
        </div>

        {/* Direct Hardware Control Buttons */}
        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-2.5">
          <button
            type="button"
            onClick={() => onControlDevice(device.id, { type: 'setpoint_delta', delta: -0.5 })}
            className="btn-glass-sm"
          >
            <Minus className="h-3.5 w-3.5 text-cyan-300" />
            Cool -0.5°C
          </button>
          <button
            type="button"
            onClick={() => onControlDevice(device.id, { type: 'setpoint_delta', delta: 0.5 })}
            className="btn-glass-sm"
          >
            <Plus className="h-3.5 w-3.5 text-amber-300" />
            Warm +0.5°C
          </button>
          <button
            type="button"
            onClick={() => onControlDevice(device.id, { type: 'toggle_door' })}
            className="btn-glass-sm"
          >
            <DoorOpen className="h-3.5 w-3.5 text-sky-300" />
            {device.doorOpen ? 'Close Door Seal' : 'Door Seal Diagnostic'}
          </button>
          <button
            type="button"
            onClick={() => onControlDevice(device.id, { type: 'toggle_power' })}
            className="btn-glass-sm"
          >
            <Power className="h-3.5 w-3.5 text-emerald-300" />
            {device.status === 'active' ? 'Standby Compressor' : 'Engage Compressor'}
          </button>
          <button
            type="button"
            onClick={() => onSimulateDevice(device.id, 'temp_high')}
            className="btn-glass-sm border-rose-400/30 text-rose-200"
          >
            <Flame className="h-3.5 w-3.5 text-rose-400" />
            Excursion Drill
          </button>
          <button
            type="button"
            onClick={() => onSimulateDevice(device.id, 'recover')}
            className="btn-glass-sm border-emerald-400/30 text-emerald-200"
          >
            <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
            Restore Nominal
          </button>
        </div>
      </div>
    </div>
  );
};
