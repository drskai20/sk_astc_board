import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardList,
  Download,
  Globe,
  LayoutDashboard,
  ShieldCheck,
  Snowflake,
  Wifi,
} from 'lucide-react';
import { platformClient, type ConnectionMode } from './services/platformApi';
import type { DashboardSnapshot, UserProfile } from './shared/types';
import { AlertsView } from './views/AlertsView';
import { ComplianceApiView } from './views/ComplianceApiView';
import { OverviewPortalView, type AppTab } from './views/OverviewPortalView';
import { PremierWebsiteView } from './views/PremierWebsiteView';
import { StoreFleetView } from './views/StoreFleetView';
import { TelemetryView } from './views/TelemetryView';
import { WorkOrdersView } from './views/WorkOrdersView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'overview', label: 'Unified Portal', shortLabel: 'Portal', icon: LayoutDashboard },
  { id: 'stores', label: 'Store Fleet', shortLabel: 'Stores', icon: Building2 },
  { id: 'telemetry', label: 'Live Telemetry', shortLabel: 'Telemetry', icon: Activity },
  { id: 'alerts', label: 'Alert Center', shortLabel: 'Alerts', icon: AlertTriangle },
  { id: 'work-orders', label: 'Work Orders', shortLabel: 'Orders', icon: ClipboardList },
  { id: 'compliance', label: 'Compliance & API', shortLabel: 'Audit/API', icon: ShieldCheck },
];

export const App: React.FC = () => {
  const [surface, setSurface] = useState<'website' | 'apps'>('website');
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [mode, setMode] = useState<ConnectionMode>('edge-pwa');
  const [currentUser, setCurrentUser] = useState<UserProfile>(platformClient.getCurrentUser());
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const unsubscribe = platformClient.subscribe((nextSnapshot, nextMode) => {
      setSnapshot(nextSnapshot);
      setMode(nextMode);
      setCurrentUser(platformClient.getCurrentUser());
    });

    platformClient.initialize().then(({ snapshot: initialSnap, mode: initialMode }) => {
      setSnapshot(initialSnap);
      setMode(initialMode);
    });

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      unsubscribe();
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <Snowflake className="h-5 w-5 animate-spin text-cyan-400" />
          Initializing SK ASTC Board Telemetry Engine...
        </div>
      </div>
    );
  }

  const openAlarmCount = snapshot.metrics.activeAlarms;

  const launchApp = (tab: AppTab = 'overview') => {
    setActiveTab(tab);
    setSurface('apps');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20 md:pb-0">
      {/* Top Unified Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setSurface('website')}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/20">
              <Snowflake className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white sm:text-base">
                  SK ASTC Board
                </span>
                <span className="hidden rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 sm:inline-block">
                  Open Source
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Free Live Web • $20 Lifetime Cross-Platform Apps
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {/* Surface Switcher: Premier 3D Website vs Operations Apps */}
            <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSurface('website')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
                  surface === 'website'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">3D Website</span>
              </button>
              <button
                type="button"
                onClick={() => setSurface('apps')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
                  surface === 'apps'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Live Apps</span>
              </button>
            </div>

            <div
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium lg:inline-flex ${
                mode === 'live-api'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
              }`}
            >
              <Wifi className="h-3 w-3" />
              <span>{mode === 'live-api' ? 'Live API + SSE' : 'Edge PWA Engine'}</span>
            </div>

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            <button
              type="button"
              onClick={() => launchApp('compliance')}
              className="hidden rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-700 sm:block"
            >
              {currentUser.role.toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {surface === 'website' ? (
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <PremierWebsiteView
            snapshot={snapshot}
            onLaunchApp={launchApp}
            onInstallPwa={installPrompt ? handleInstallPwa : null}
          />
        </main>
      ) : (
        <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
          {/* Desktop App Switcher Sidebar */}
          <aside className="hidden w-56 shrink-0 md:block">
            <nav className="sticky top-20 space-y-1.5">
              <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Unified Apps
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30'
                        : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.id === 'alerts' && openAlarmCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {openAlarmCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Active App Content */}
          <main className="min-w-0 flex-1">
            {activeTab === 'overview' && (
              <OverviewPortalView
                snapshot={snapshot}
                onNavigate={setActiveTab}
                onQuickSimulate={async (deviceId, scenario) => {
                  await platformClient.simulateExcursion(deviceId, scenario);
                  setActiveTab('alerts');
                }}
              />
            )}

            {activeTab === 'stores' && (
              <StoreFleetView
                snapshot={snapshot}
                onRegisterDevice={(input) => platformClient.registerDevice(input)}
                onUpdateThresholds={(id, thresholds) => platformClient.updateThresholds(id, thresholds)}
              />
            )}

            {activeTab === 'telemetry' && (
              <TelemetryView
                snapshot={snapshot}
                onSimulate={(id, scenario) => platformClient.simulateExcursion(id, scenario)}
              />
            )}

            {activeTab === 'alerts' && (
              <AlertsView
                snapshot={snapshot}
                onAcknowledge={(id) => platformClient.acknowledgeAlarm(id)}
                onResolve={(id, note) => platformClient.resolveAlarm(id, note)}
                onEscalate={(id) => platformClient.escalateAlarm(id)}
              />
            )}

            {activeTab === 'work-orders' && (
              <WorkOrdersView
                snapshot={snapshot}
                onCreateWorkOrder={(params) => platformClient.createWorkOrder(params)}
                onAssign={(id) => platformClient.assignWorkOrder(id)}
                onUpdateStatus={(id, status, note) =>
                  platformClient.updateWorkOrderStatus(id, status, note)
                }
              />
            )}

            {activeTab === 'compliance' && (
              <ComplianceApiView
                snapshot={snapshot}
                currentUser={currentUser}
                mode={mode}
                apiBaseUrl={platformClient.getApiBaseUrl()}
                onSwitchUser={async (email) => {
                  const user = await platformClient.login(email);
                  setCurrentUser(user);
                }}
                onSetApiUrl={async (url) => {
                  await platformClient.setCustomApiUrl(url);
                }}
                onProbeEndpoint={(ep) => platformClient.runApiEndpointProbe(ep)}
                onResetDemo={() => platformClient.resetEdgeDemo()}
              />
            )}
          </main>
        </div>
      )}

      {/* Mobile Bottom App Navigation Bar */}
      {surface === 'apps' && (
        <nav className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-6 border-t border-slate-800 bg-slate-950/95 backdrop-blur md:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-2 text-[10px] ${
                  isActive ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                <Icon className="mb-0.5 h-4 w-4" />
                <span>{item.shortLabel}</span>
                {item.id === 'alerts' && openAlarmCount > 0 && (
                  <span className="absolute top-1 right-2 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default App;
