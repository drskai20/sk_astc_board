import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Cpu,
  ShieldCheck,
  Thermometer,
  Zap,
} from 'lucide-react';
import type { DashboardSnapshot } from '../shared/types';
import { calculateAnomalyScore } from '../shared/anomaly';

export type AppTab =
  | 'overview'
  | 'stores'
  | 'telemetry'
  | 'alerts'
  | 'work-orders'
  | 'compliance'
  | 'crm';

interface OverviewPortalViewProps {
  snapshot: DashboardSnapshot;
  onNavigate: (tab: AppTab) => void;
  onQuickSimulate: (deviceId: number, scenario: 'temp_high' | 'recover') => Promise<void>;
}

export const OverviewPortalView: React.FC<OverviewPortalViewProps> = ({
  snapshot,
  onNavigate,
  onQuickSimulate,
}) => {
  const { metrics, stores, devices, alarms, workOrders } = snapshot;
  const openAlarms = alarms.filter((a) => !a.resolvedAt);

  return (
    <div className="space-y-6">
      {/* Unified Website Hero & Architecture Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 p-6 md:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
              <Zap className="h-3.5 w-3.5" />
              Unified Web Platform + Installable PWA + Open-Source IoT API
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              SK ASTC Board • Cold-Chain & Store Monitoring Command Center
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 md:text-base">
              Real-time refrigeration telemetry, AI anomaly scoring, multi-site RBAC control, automated work order dispatch, and FDA/IFS compliance auditing across 2,500+ retail locations—powered 100% by free open-source frameworks.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('telemetry')}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Open Live Telemetry App
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onQuickSimulate(101, 'temp_high')}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-300 transition hover:bg-amber-500/20"
              >
                <AlertTriangle className="h-4 w-4" />
                Test End-to-End Excursion Workflow
              </button>
            </div>
          </div>

          {/* Workflow Pipeline Map */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-[430px] lg:grid-cols-2">
            {[
              { step: '1. IoT Telemetry', desc: '5s WebSocket / SSE stream', icon: Thermometer, tab: 'telemetry' as AppTab },
              { step: '2. AI Anomaly', desc: 'Baseline drift & slope score', icon: Cpu, tab: 'telemetry' as AppTab },
              { step: '3. Alert Escalation', desc: 'Ack, resolve & auto-rules', icon: AlertTriangle, tab: 'alerts' as AppTab },
              { step: '4. Work Order CRM', desc: 'Auto-assign & FDA audit', icon: ClipboardList, tab: 'work-orders' as AppTab },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-cyan-500/40 hover:bg-slate-900"
              >
                <item.icon className="mb-1.5 h-4 w-4 text-cyan-400" />
                <div className="text-xs font-semibold text-white">{item.step}</div>
                <div className="text-[11px] text-slate-400">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Managed Estate</span>
            <Building2 className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{metrics.totalManagedLocations.toLocaleString()}+</div>
          <div className="mt-1 text-xs text-emerald-400">{metrics.activeStores} regional hubs online</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monitored Units</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            {metrics.onlineDevices}/{metrics.totalDevices}
          </div>
          <div className="mt-1 text-xs text-slate-400">Refrigerators, freezers & cases</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Alerts</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{metrics.activeAlarms}</div>
          <div className="mt-1 text-xs text-rose-300">{metrics.criticalAlarms} critical excursions</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Work Orders</span>
            <ClipboardList className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{metrics.openWorkOrders}</div>
          <div className="mt-1 text-xs text-slate-400">MTTR {metrics.averageMttrHours}h • {metrics.crmSyncedCount} CRM synced</div>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>FDA / IFS Score</span>
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{metrics.complianceRate}%</div>
          <div className="mt-1 text-xs text-slate-400">Audit trail active</div>
        </div>
      </section>

      {/* Live Store Matrix & Active Incident Feed */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Live Store & Unit Telemetry</h2>
            <button
              type="button"
              onClick={() => onNavigate('stores')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Manage Fleet →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {devices.map((device) => {
              const store = stores.find((s) => s.id === device.storeId);
              const anomaly = calculateAnomalyScore(
                device.temperature,
                device.baselineTemperature,
                device.thresholds,
                snapshot.historyByDevice[device.id] ?? [],
              );
              return (
                <div
                  key={device.id}
                  className={`rounded-xl border p-4 transition ${
                    device.isAlarmed || anomaly.severity === 'critical'
                      ? 'border-rose-500/40 bg-rose-950/20'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{device.name}</div>
                      <div className="text-xs text-slate-400">{store?.name}</div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        device.status === 'active'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {device.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between">
                    <div className="text-2xl font-bold text-cyan-300">
                      {device.temperature.toFixed(1)}°C
                    </div>
                    <div className="text-xs text-slate-400">
                      RH {device.humidity}% • Anomaly{' '}
                      <span
                        className={
                          anomaly.deviationScore >= 50 ? 'font-semibold text-rose-300' : 'text-slate-200'
                        }
                      >
                        {anomaly.deviationScore}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Live Incident Queue</h2>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              View All →
            </button>
          </div>

          {openAlarms.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-950/15 p-6 text-center">
              <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-400" />
              <div className="text-sm font-medium text-emerald-300">All units nominal</div>
              <div className="mt-1 text-xs text-slate-400">No unresolved temperature excursions.</div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {openAlarms.slice(0, 4).map((alarm) => (
                <div
                  key={alarm.id}
                  className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-rose-300 uppercase">{alarm.severity}</span>
                    <span className="text-slate-400">
                      {new Date(alarm.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="mt-1 font-medium text-white">{alarm.deviceName}</div>
                  <div className="mt-0.5 text-slate-300">{alarm.message}</div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-slate-800 pt-3">
            <div className="text-xs font-medium text-slate-300">Recent Automated Work Orders</div>
            <div className="mt-2 space-y-2">
              {workOrders.slice(0, 3).map((wo) => (
                <div
                  key={wo.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{wo.workOrderNumber}</div>
                    <div className="text-slate-400">{wo.deviceName}</div>
                  </div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-cyan-300">
                    {wo.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
