import React, { useState } from 'react';
import { Download, Globe, KeyRound, Play, RefreshCw, ShieldCheck, Terminal } from 'lucide-react';
import { SEED_USERS } from '../shared/seedData';
import type { DashboardSnapshot, UserProfile } from '../shared/types';
import type { ConnectionMode } from '../services/platformApi';

interface ComplianceApiViewProps {
  snapshot: DashboardSnapshot;
  currentUser: UserProfile;
  mode: ConnectionMode;
  apiBaseUrl: string;
  onSwitchUser: (email: string) => Promise<void>;
  onSetApiUrl: (url: string) => Promise<void>;
  onProbeEndpoint: (endpoint: string) => Promise<{ status: number; body: unknown }>;
  onResetDemo: () => void;
}

const ENDPOINTS = [
  '/api/v1/health',
  '/api/v1/stores',
  '/api/v1/devices',
  '/api/v1/alarms',
  '/api/v1/work-orders',
  '/api/v1/audit-logs',
];

export const ComplianceApiView: React.FC<ComplianceApiViewProps> = ({
  snapshot,
  currentUser,
  mode,
  apiBaseUrl,
  onSwitchUser,
  onSetApiUrl,
  onProbeEndpoint,
  onResetDemo,
}) => {
  const [urlInput, setUrlInput] = useState(apiBaseUrl);
  const [selectedEndpoint, setSelectedEndpoint] = useState('/api/v1/health');
  const [probeResult, setProbeResult] = useState<string>('');

  const sanitizeCsvCell = (raw: string | number): string => {
    const str = String(raw);
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replaceAll('"', '""')}"`;
  };

  const exportAuditCsv = () => {
    const header = 'id,timestamp,userEmail,role,action,resource,details';
    const rows = snapshot.auditLogs.map((log) =>
      [
        log.id,
        sanitizeCsvCell(log.timestamp),
        sanitizeCsvCell(log.userEmail),
        sanitizeCsvCell(log.role),
        sanitizeCsvCell(log.action),
        sanitizeCsvCell(log.resource),
        sanitizeCsvCell(log.details),
      ].join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sk-astc-compliance-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runProbe = async () => {
    const res = await onProbeEndpoint(selectedEndpoint);
    setProbeResult(JSON.stringify(res, null, 2));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            FDA/IFS Compliance, RBAC & Open API Explorer
          </h2>
          <p className="text-sm text-slate-400">
            Role-based access control, exportable regulatory audit trail, and live backend connector.
          </p>
        </div>

        <button
          type="button"
          onClick={exportAuditCsv}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <Download className="h-4 w-4" />
          Export Audit CSV
        </button>
      </div>

      {/* RBAC + Free Backend Connector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <KeyRound className="h-4 w-4 text-cyan-400" />
            Active RBAC Persona ({currentUser.role.toUpperCase()})
          </div>
          <p className="text-xs text-slate-400">
            Signed in as <strong className="text-slate-200">{currentUser.name}</strong> ({currentUser.email}). Switch role to test JWT / audit trail attribution.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SEED_USERS.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onSwitchUser(u.email)}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  currentUser.email === u.email
                    ? 'border-cyan-500 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">{u.name}</div>
                <div className="text-[11px] text-slate-400">
                  Role: {u.role} • {u.department}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-cyan-400" />
              Unified Runtime Mode
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                mode === 'live-api'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-cyan-500/15 text-cyan-300'
              }`}
            >
              {mode === 'live-api' ? 'Live Server API + SSE' : 'Edge PWA Engine (Zero-Cost Static)'}
            </span>
          </div>

          <p className="text-xs text-slate-400">
            Works 100% standalone on GitHub Pages at $0 cost, or connects to your self-hosted / Render / Docker Node API server.
          </p>

          <div className="flex flex-wrap gap-2">
            <input
              type="url"
              placeholder="Optional API URL (e.g. http://localhost:3002)"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={() => onSetApiUrl(urlInput)}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              Connect
            </button>
            {mode === 'edge-pwa' && (
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:border-slate-600"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Restore Baseline State
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive API Explorer */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Terminal className="h-4 w-4 text-cyan-400" />
          REST API Explorer
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedEndpoint}
            onChange={(e) => setSelectedEndpoint(e.target.value)}
            className="min-w-[240px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-cyan-300"
          >
            {ENDPOINTS.map((ep) => (
              <option key={ep} value={ep}>
                GET {ep}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={runProbe}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Play className="h-3.5 w-3.5" />
            Execute Request
          </button>
        </div>
        {probeResult && (
          <pre className="max-h-60 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
            {probeResult}
          </pre>
        )}
      </div>

      {/* Audit Trail */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          FDA Food Code / IFS Immutable Audit Trail ({snapshot.auditLogs.length})
        </div>
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {snapshot.auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="font-mono font-semibold text-cyan-300">{log.action}</span>{' '}
                <span className="text-slate-400">on</span>{' '}
                <span className="font-mono text-slate-200">{log.resource}</span>
                <div className="mt-0.5 text-slate-300">{log.details}</div>
              </div>
              <div className="text-right text-[11px] text-slate-400">
                <div>
                  {log.userEmail} ({log.role})
                </div>
                <div>{new Date(log.timestamp).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
