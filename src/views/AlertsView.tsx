import React, { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { DashboardSnapshot } from '../shared/types';

interface AlertsViewProps {
  snapshot: DashboardSnapshot;
  onAcknowledge: (alarmId: number) => Promise<void>;
  onResolve: (alarmId: number, note: string) => Promise<void>;
  onEscalate: (alarmId: number) => Promise<void>;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  snapshot,
  onAcknowledge,
  onResolve,
  onEscalate,
}) => {
  const [filter, setFilter] = useState<'open' | 'all' | 'critical'>('open');
  const [notes, setNotes] = useState<Record<number, string>>({});

  const alarms = snapshot.alarms.filter((a) => {
    if (filter === 'open') return !a.resolvedAt;
    if (filter === 'critical') return !a.resolvedAt && a.severity === 'critical';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Alert Management & Escalation Center</h2>
          <p className="text-sm text-slate-400">
            Acknowledge excursions, log corrective actions, or escalate incidents to automated field dispatch.
          </p>
        </div>

        <div className="flex gap-2">
          {(['open', 'critical', 'all'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                filter === key
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {alarms.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-950/15 p-10 text-center">
          <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-400" />
          <div className="text-base font-semibold text-emerald-300">No matching alerts</div>
          <p className="mt-1 text-sm text-slate-400">
            All cold-chain units in this filter are operating safely.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {alarms.map((alarm) => (
            <div
              key={alarm.id}
              className={`rounded-2xl border p-5 ${
                alarm.resolvedAt
                  ? 'border-slate-800 bg-slate-900/40 opacity-80'
                  : alarm.severity === 'critical'
                    ? 'border-rose-500/40 bg-rose-950/20'
                    : 'border-amber-500/30 bg-amber-950/15'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle
                      className={`h-4 w-4 ${
                        alarm.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <span className="font-semibold text-white">{alarm.deviceName}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {alarm.storeName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        alarm.severity === 'critical'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {alarm.severity}
                    </span>
                    {alarm.resolvedAt && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">
                        Resolved
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-200">{alarm.message}</p>
                  <div className="text-xs text-slate-400">
                    Measured: <strong>{alarm.value}°C</strong> • Threshold: {alarm.threshold}°C •
                    Created {new Date(alarm.createdAt).toLocaleString()}
                    {alarm.acknowledgedBy && ` • Ack by ${alarm.acknowledgedBy}`}
                  </div>
                </div>

                {!alarm.resolvedAt && (
                  <div className="flex flex-wrap gap-2">
                    {!alarm.confirmed && (
                      <button
                        type="button"
                        onClick={() => onAcknowledge(alarm.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Acknowledge
                      </button>
                    )}

                    {alarm.severity !== 'critical' && (
                      <button
                        type="button"
                        onClick={() => onEscalate(alarm.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Escalate
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!alarm.resolvedAt && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/70 pt-3">
                  <input
                    type="text"
                    placeholder="Corrective action / FDA compliance note..."
                    value={notes[alarm.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [alarm.id]: e.target.value }))}
                    className="min-w-[240px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onResolve(
                        alarm.id,
                        notes[alarm.id]?.trim() || 'Verified return to safe food-code temperature',
                      )
                    }
                    className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    Resolve Alert
                  </button>
                </div>
              )}

              {alarm.resolutionNote && (
                <div className="mt-3 rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                  <strong>Resolution Note:</strong> {alarm.resolutionNote}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
