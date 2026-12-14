import React from 'react';
import type { AlertThresholds, TemperatureReading } from '../shared/types';

interface TemperatureChartProps {
  readings: TemperatureReading[];
  baseline: number;
  thresholds: AlertThresholds;
}

export const TemperatureChart: React.FC<TemperatureChartProps> = ({
  readings,
  baseline,
  thresholds,
}) => {
  if (readings.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 text-sm text-slate-400">
        Waiting for telemetry readings...
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padX = 44;
  const padY = 24;

  const temps = readings.map((r) => r.temperature);
  const allVals = [...temps, baseline, thresholds.high, thresholds.low];
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(2, rawMax - rawMin);
  const minVal = rawMin - span * 0.15;
  const maxVal = rawMax + span * 0.15;

  const xFor = (i: number) =>
    padX + (i / Math.max(1, readings.length - 1)) * (width - padX * 2);
  const yFor = (val: number) =>
    height - padY - ((val - minVal) / (maxVal - minVal)) * (height - padY * 2);

  const linePoints = readings.map((r, i) => `${xFor(i).toFixed(1)},${yFor(r.temperature).toFixed(1)}`).join(' ');
  const areaPath = `M ${xFor(0).toFixed(1)},${height - padY} L ${readings
    .map((r, i) => `${xFor(i).toFixed(1)},${yFor(r.temperature).toFixed(1)}`)
    .join(' L ')} L ${xFor(readings.length - 1).toFixed(1)},${height - padY} Z`;

  const highY = yFor(thresholds.high);
  const lowY = yFor(thresholds.low);
  const baseY = yFor(baseline);
  const latest = readings[readings.length - 1];

  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70 p-3">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full">
        <defs>
          <linearGradient id="tempArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Threshold guide lines */}
        <line
          x1={padX}
          x2={width - padX}
          y1={highY}
          y2={highY}
          stroke="#f59e0b"
          strokeDasharray="4 4"
          strokeOpacity="0.6"
        />
        <text x={width - padX + 4} y={highY + 3} fill="#fbbf24" fontSize="10">
          Hi {thresholds.high}°
        </text>

        <line
          x1={padX}
          x2={width - padX}
          y1={baseY}
          y2={baseY}
          stroke="#38bdf8"
          strokeDasharray="2 4"
          strokeOpacity="0.5"
        />

        <line
          x1={padX}
          x2={width - padX}
          y1={lowY}
          y2={lowY}
          stroke="#60a5fa"
          strokeDasharray="4 4"
          strokeOpacity="0.6"
        />
        <text x={width - padX + 4} y={lowY + 3} fill="#93c5fd" fontSize="10">
          Lo {thresholds.low}°
        </text>

        {/* Y axis bounds */}
        <text x={4} y={padY + 4} fill="#94a3b8" fontSize="10">
          {maxVal.toFixed(1)}°C
        </text>
        <text x={4} y={height - padY} fill="#94a3b8" fontSize="10">
          {minVal.toFixed(1)}°C
        </text>

        {/* Area & line */}
        <path d={areaPath} fill="url(#tempArea)" />
        <polyline
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={linePoints}
        />

        {/* Points */}
        {readings.map((r, idx) => {
          const isAlert = r.temperature >= thresholds.high || r.temperature <= thresholds.low;
          return (
            <circle
              key={`${r.timestamp}-${idx}`}
              cx={xFor(idx)}
              cy={yFor(r.temperature)}
              r={idx === readings.length - 1 ? 4.5 : 2.2}
              fill={isAlert ? '#f43f5e' : '#22d3ee'}
            >
              <title>
                {new Date(r.timestamp).toLocaleTimeString()} • {r.temperature.toFixed(2)}°C (Anomaly:{' '}
                {r.anomalyScore}%)
              </title>
            </circle>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-xs text-slate-400">
        <span>
          Window: {readings.length} samples • Baseline: <strong className="text-slate-200">{baseline}°C</strong>
        </span>
        <span>
          Latest: <strong className="text-cyan-300">{latest.temperature.toFixed(2)}°C</strong> • Humidity:{' '}
          <strong className="text-slate-200">{latest.humidity}%</strong>
        </span>
      </div>
    </div>
  );
};
