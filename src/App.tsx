import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardList,
  Crown,
  Download,
  Globe,
  Headset,
  LayoutDashboard,
  Lock,
  Moon,
  Radio,
  ShieldCheck,
  Snowflake,
  Sun,
  Wifi,
} from 'lucide-react';
import { GenAiControlAgent } from './components/GenAiControlAgent';
import { SocialShareBar } from './components/SocialShareBar';
import {
  activateLifetimeMembership,
  clearLifetimeMembership,
  loadMembership,
  type LifetimeMembershipState,
  type PaymentMethod,
} from './services/membership';
import { platformClient, type ConnectionMode } from './services/platformApi';
import type { DashboardSnapshot, UserProfile } from './shared/types';
import { AlertsView } from './views/AlertsView';
import { ComplianceApiView } from './views/ComplianceApiView';
import { CustomerCrmView } from './views/CustomerCrmView';
import { OverviewPortalView, type AppTab } from './views/OverviewPortalView';
import { PremierWebsiteView } from './views/PremierWebsiteView';
import { StoreFleetView } from './views/StoreFleetView';
import { TelemetryView } from './views/TelemetryView';
import { WorkOrdersView } from './views/WorkOrdersView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const THEME_STORAGE_KEY = 'sk_astc_theme_mode_v1';
const FONT_STORAGE_KEY = 'sk_astc_font_scale_v1';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  liveAllowedForFree: boolean;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'telemetry', label: 'Live Telemetry', shortLabel: 'Live', liveAllowedForFree: true, icon: Radio },
  { id: 'crm', label: 'Customer CRM', shortLabel: 'CRM', liveAllowedForFree: true, icon: Headset },
  { id: 'overview', label: 'Unified Portal', shortLabel: 'Portal', liveAllowedForFree: false, icon: LayoutDashboard },
  { id: 'stores', label: 'Store Fleet', shortLabel: 'Stores', liveAllowedForFree: false, icon: Building2 },
  { id: 'alerts', label: 'Alert Center', shortLabel: 'Alerts', liveAllowedForFree: false, icon: AlertTriangle },
  { id: 'work-orders', label: 'Work Orders', shortLabel: 'Orders', liveAllowedForFree: false, icon: ClipboardList },
  { id: 'compliance', label: 'Compliance & API', shortLabel: 'Audit', liveAllowedForFree: false, icon: ShieldCheck },
];

export const App: React.FC = () => {
  const [surface, setSurface] = useState<'website' | 'apps'>('website');
  const [activeTab, setActiveTab] = useState<AppTab>('telemetry');
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [mode, setMode] = useState<ConnectionMode>('edge-pwa');
  const [currentUser, setCurrentUser] = useState<UserProfile>(platformClient.getCurrentUser());
  const [membership, setMembership] = useState<LifetimeMembershipState>(() => loadMembership());
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [openUpgradeModalSignal, setOpenUpgradeModalSignal] = useState(0);

  const [themeMode, setThemeMode] = useState<'dark' | 'bright'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'bright' ? 'bright' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [fontSizePx, setFontSizePx] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(FONT_STORAGE_KEY));
      return saved >= 14 && saved <= 22 ? saved : 16;
    } catch {
      return 16;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'bright') {
      root.classList.add('theme-bright');
    } else {
      root.classList.remove('theme-bright');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // ignore
    }
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSizePx}px`;
    try {
      localStorage.setItem(FONT_STORAGE_KEY, String(fontSizePx));
    } catch {
      // ignore
    }
  }, [fontSizePx]);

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
          Initializing SK ASTC Board 3D Telemetry & CRM Engine...
        </div>
      </div>
    );
  }

  const isLifetimeMember = membership.isLifetimeMember;
  const openAlarmCount = snapshot.metrics.activeAlarms;

  const launchApp = (tab?: AppTab) => {
    const requested = tab ?? (isLifetimeMember ? 'overview' : 'telemetry');
    if (!isLifetimeMember && requested !== 'telemetry' && requested !== 'crm') {
      setActiveTab('telemetry');
      setSurface('apps');
    } else {
      setActiveTab(requested);
      setSurface('apps');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectNavTab = (item: (typeof NAV_ITEMS)[number]) => {
    if (!isLifetimeMember && !item.liveAllowedForFree) {
      setSurface('website');
      setOpenUpgradeModalSignal((n) => n + 1);
      return;
    }
    setActiveTab(item.id);
  };

  const handleActivateLifetime = (
    email: string,
    options?: {
      key?: string;
      orderId?: string;
      paymentMethod?: PaymentMethod;
      transactionRef?: string;
    },
  ) => {
    const next = activateLifetimeMembership(email, options);
    setMembership(next);
  };

  const handleResetMembership = () => {
    setMembership(clearLifetimeMembership());
    setActiveTab('telemetry');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 pb-20 md:pb-0">
      {/* Top Unified Glass Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setSurface('website')}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/25">
              <Snowflake className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white sm:text-base">
                  SK ASTC Board
                </span>
                {isLifetimeMember ? (
                  <span className="hidden items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 sm:inline-flex">
                    <Crown className="h-3 w-3" />
                    $20 LIFETIME
                  </span>
                ) : (
                  <span className="hidden rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 sm:inline-block">
                    FREE LIVE + CRM
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400">
                {isLifetimeMember
                  ? 'All Apps, Customer CRM, GitHub Repo & Releases Open'
                  : 'Free Live & Customer CRM • $20 Lifetime Unlocks All'}
              </div>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {/* Surface Switcher: Icon-only Showcase + Customer CRM + Live View */}
            <div className="flex rounded-xl border border-white/10 bg-white/5 p-0.5 text-xs backdrop-blur-md">
              <button
                type="button"
                onClick={() => setSurface('website')}
                title="Platform Showcase"
                aria-label="Platform Showcase"
                className={`inline-flex items-center justify-center rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  surface === 'website'
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => launchApp('crm')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  surface === 'apps' && activeTab === 'crm'
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Headset className="h-3.5 w-3.5" />
                <span>Customer CRM</span>
              </button>
              <button
                type="button"
                onClick={() => launchApp(isLifetimeMember ? 'overview' : 'telemetry')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  surface === 'apps' && activeTab !== 'crm'
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                <span>{isLifetimeMember ? 'All Apps' : 'Live View'}</span>
              </button>
            </div>

            {/* Font Size Increase / Decrease */}
            <div
              className="flex items-center rounded-xl border border-white/10 bg-white/5 p-0.5 text-[11px] backdrop-blur-md"
              role="group"
              aria-label="Font size controls"
            >
              <button
                type="button"
                onClick={() => setFontSizePx((s) => Math.max(14, s - 2))}
                className="rounded-lg px-2 py-1 font-bold text-slate-300 hover:bg-white/10"
                title="Decrease font size"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontSizePx(16)}
                className="rounded-lg px-2 py-1 font-semibold text-cyan-300 hover:bg-white/10"
                title="Reset font size"
              >
                {fontSizePx}px
              </button>
              <button
                type="button"
                onClick={() => setFontSizePx((s) => Math.min(22, s + 2))}
                className="rounded-lg px-2 py-1 font-bold text-slate-300 hover:bg-white/10"
                title="Increase font size"
              >
                A+
              </button>
            </div>

            {/* Dark / White Bright Mode Toggle (Icon Only) */}
            <button
              type="button"
              onClick={() => setThemeMode((m) => (m === 'dark' ? 'bright' : 'dark'))}
              className="btn-glass-sm px-2.5 py-1.5"
              title={themeMode === 'dark' ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
              aria-label={themeMode === 'dark' ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
            >
              {themeMode === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-sky-600" />
              )}
            </button>

            {!isLifetimeMember && (
              <button
                type="button"
                onClick={() => {
                  setSurface('website');
                  setOpenUpgradeModalSignal((n) => n + 1);
                }}
                className="btn-solid-amber px-3 py-1.5 text-xs"
              >
                <Crown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">$20 Lifetime</span>
                <span className="sm:hidden">$20</span>
              </button>
            )}

            <div
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium xl:inline-flex ${
                mode === 'live-api'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
              }`}
            >
              <Wifi className="h-3 w-3" />
              <span>{mode === 'live-api' ? 'Live API + SSE' : 'Edge PWA'}</span>
            </div>

            {installPrompt && (
              <button type="button" onClick={handleInstallPwa} className="btn-glass-sm">
                <Download className="h-3.5 w-3.5" />
                PWA
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1">
        {surface === 'website' ? (
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <PremierWebsiteView
              snapshot={snapshot}
              membership={membership}
              openModalSignal={openUpgradeModalSignal}
              onActivateLifetime={handleActivateLifetime}
              onResetMembership={handleResetMembership}
              onLaunchApp={launchApp}
              onInstallPwa={installPrompt ? handleInstallPwa : null}
              onControlDevice={(deviceId, action) => platformClient.controlDevice(deviceId, action)}
              onSimulateDevice={(deviceId, scenario) =>
                platformClient.simulateExcursion(deviceId, scenario)
              }
            />
          </main>
        ) : (
          <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
            {/* Desktop App Switcher Sidebar */}
            <aside className="hidden w-60 shrink-0 md:block">
              <nav className="sticky top-20 space-y-1.5">
                <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  {isLifetimeMember ? 'Premier Lifetime Suite' : 'Live & Customer CRM'}
                </div>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const locked = !isLifetimeMember && !item.liveAllowedForFree;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNavTab(item)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30'
                          : locked
                            ? 'text-slate-500 hover:bg-white/5 hover:text-amber-200'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      {locked ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          <Lock className="h-2.5 w-2.5" />
                          $20
                        </span>
                      ) : (
                        item.id === 'alerts' &&
                        openAlarmCount > 0 && (
                          <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {openAlarmCount}
                          </span>
                        )
                      )}
                    </button>
                  );
                })}

                {!isLifetimeMember && (
                  <div className="glass-card mt-4 border-amber-400/30 p-3.5 text-xs">
                    <div className="font-semibold text-amber-200">Premier $20 Lifetime Member</div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Upgrade once for Fleet, Alerts, Work Orders, Compliance, GitHub Releases & Source Repo.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSurface('website');
                        setOpenUpgradeModalSignal((n) => n + 1);
                      }}
                      className="btn-solid-amber mt-3 w-full py-2 text-xs"
                    >
                      Unlock All ($20)
                    </button>
                  </div>
                )}
              </nav>
            </aside>

            {/* Active App Content */}
            <main className="min-w-0 flex-1">
              {activeTab === 'telemetry' && (
                <TelemetryView
                  snapshot={snapshot}
                  onSimulate={(id, scenario) => platformClient.simulateExcursion(id, scenario)}
                />
              )}

              {activeTab === 'crm' && <CustomerCrmView />}

              {isLifetimeMember && activeTab === 'overview' && (
                <OverviewPortalView
                  snapshot={snapshot}
                  onNavigate={setActiveTab}
                  onQuickSimulate={async (deviceId, scenario) => {
                    await platformClient.simulateExcursion(deviceId, scenario);
                    setActiveTab('alerts');
                  }}
                />
              )}

              {isLifetimeMember && activeTab === 'stores' && (
                <StoreFleetView
                  snapshot={snapshot}
                  onRegisterDevice={(input) => platformClient.registerDevice(input)}
                  onUpdateThresholds={(id, thresholds) =>
                    platformClient.updateThresholds(id, thresholds)
                  }
                />
              )}

              {isLifetimeMember && activeTab === 'alerts' && (
                <AlertsView
                  snapshot={snapshot}
                  onAcknowledge={(id) => platformClient.acknowledgeAlarm(id)}
                  onResolve={(id, note) => platformClient.resolveAlarm(id, note)}
                  onEscalate={(id) => platformClient.escalateAlarm(id)}
                />
              )}

              {isLifetimeMember && activeTab === 'work-orders' && (
                <WorkOrdersView
                  snapshot={snapshot}
                  onCreateWorkOrder={(params) => platformClient.createWorkOrder(params)}
                  onAssign={(id) => platformClient.assignWorkOrder(id)}
                  onUpdateStatus={(id, status, note) =>
                    platformClient.updateWorkOrderStatus(id, status, note)
                  }
                />
              )}

              {isLifetimeMember && activeTab === 'compliance' && (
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
      </div>

      {/* Unified Aligned Footer with Official Social Media Icons */}
      <footer className="mt-10 border-t border-white/10 bg-slate-950/90 py-8 backdrop-blur-xl">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-6 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Snowflake className="h-4 w-4 text-cyan-400" />
              SK ASTC Board • Unified Cold-Chain & Customer CRM
            </div>
            <p className="text-xs text-slate-400">
              Free Live Telemetry & Customer CRM • $20 Premier Lifetime for Apple Silicon Mac, Windows, Linux, Android & iOS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-3 lg:justify-center">
            <button
              type="button"
              onClick={() => setSurface('website')}
              className="btn-glass-sm px-2.5"
              title="Platform Showcase"
              aria-label="Platform Showcase"
            >
              <Globe className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => launchApp('crm')} className="btn-glass-sm">
              Customer CRM
            </button>
            <button type="button" onClick={() => launchApp('telemetry')} className="btn-glass-sm">
              Live Monitor
            </button>
          </div>

          <div className="flex flex-col items-start gap-2 lg:col-span-4 lg:items-end">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Share Website on Social Media
            </span>
            <SocialShareBar />
          </div>
        </div>
      </footer>

      {/* Mobile Bottom App Navigation Bar */}
      {surface === 'apps' && (
        <nav className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-7 border-t border-white/10 bg-slate-950/95 backdrop-blur-xl md:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const locked = !isLifetimeMember && !item.liveAllowedForFree;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item)}
                className={`relative flex flex-col items-center justify-center py-2 text-[10px] ${
                  isActive ? 'text-cyan-300' : locked ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                <Icon className="mb-0.5 h-4 w-4" />
                <span>{item.shortLabel}</span>
                {locked && <Lock className="absolute top-1 right-1.5 h-2.5 w-2.5 text-amber-400" />}
              </button>
            );
          })}
        </nav>
      )}

      {/* Single Unified GenAI Control Agent Chatbot (Chat + WhatsApp Pay + Share) */}
      <GenAiControlAgent
        snapshot={snapshot}
        membership={membership}
        onActivateLifetime={handleActivateLifetime}
        onOpenFullCheckout={() => {
          setSurface('website');
          setOpenUpgradeModalSignal((n) => n + 1);
        }}
      />
    </div>
  );
};

export default App;
