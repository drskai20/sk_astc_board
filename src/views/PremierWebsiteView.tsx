import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  Cpu,
  Crown,
  DoorOpen,
  Download,
  ExternalLink,
  Flame,
  KeyRound,
  Laptop,
  Lock,
  Minus,
  Monitor,
  Plus,
  Power,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Hero3DScene } from '../components/Hero3DScene';
import { calculateAnomalyScore } from '../shared/anomaly';
import type { LifetimeMembershipState } from '../services/membership';
import type { DashboardSnapshot } from '../shared/types';
import type { AppTab } from './OverviewPortalView';

interface PremierWebsiteViewProps {
  snapshot: DashboardSnapshot;
  membership: LifetimeMembershipState;
  openModalSignal: number;
  onActivateLifetime: (email: string, key?: string) => void;
  onResetMembership: () => void;
  onLaunchApp: (tab?: AppTab) => void;
  onInstallPwa: (() => Promise<void>) | null;
  onControlDevice: (
    deviceId: number,
    action: { type: 'setpoint_delta'; delta: number } | { type: 'toggle_door' } | { type: 'toggle_power' },
  ) => Promise<void>;
  onSimulateDevice: (
    deviceId: number,
    scenario: 'temp_high' | 'temp_low' | 'door_open' | 'unit_stopped' | 'recover',
  ) => Promise<void>;
}

type TargetPlatformId = 'macos-arm64' | 'windows' | 'linux' | 'android' | 'ios';

interface PlatformSpec {
  id: TargetPlatformId;
  name: string;
  badge: string;
  chipset: string;
  artifact: string;
  installNote: string;
  icon: React.FC<{ className?: string }>;
}

const PLATFORMS: PlatformSpec[] = [
  {
    id: 'macos-arm64',
    name: 'macOS Apple Silicon',
    badge: 'M1 / M2 / M3 / M4 Native',
    chipset: 'arm64 (Universal DMG)',
    artifact: 'SK-ASTC-Board-1.0.0-arm64.dmg',
    installNote: 'Native Apple Silicon desktop installer built via Electron on macOS runners.',
    icon: Cpu,
  },
  {
    id: 'windows',
    name: 'Windows Desktop',
    badge: 'Windows 10 / 11',
    chipset: 'x64 & arm64 (NSIS .exe)',
    artifact: 'SK-ASTC-Board-Setup-1.0.0.exe',
    installNote: 'NSIS installer & portable executable for store operations workstations.',
    icon: Monitor,
  },
  {
    id: 'linux',
    name: 'Linux Desktop',
    badge: 'Ubuntu / Fedora / Debian',
    chipset: 'x64 & arm64 (AppImage / .deb)',
    artifact: 'SK-ASTC-Board-1.0.0.AppImage',
    installNote: 'Universal AppImage & Debian package for warehouse kiosk terminals.',
    icon: Laptop,
  },
  {
    id: 'android',
    name: 'Android Mobile & Tablet',
    badge: 'Android 10+',
    chipset: 'arm64-v8a APK + PWA',
    artifact: 'sk-astc-board-1.0.0-android.apk',
    installNote: 'Capacitor Android APK build or instant browser PWA installation.',
    icon: Smartphone,
  },
  {
    id: 'ios',
    name: 'iOS & iPadOS (Apple Silicon)',
    badge: 'iPhone / iPad A-Series & M-Series',
    chipset: 'arm64 Xcode / Safari PWA',
    artifact: 'sk-astc-board-1.0.0-ios-capacitor.zip',
    installNote: 'Apple Silicon iOS/iPadOS Capacitor project & Safari standalone PWA.',
    icon: Smartphone,
  },
];

const REPO_URL = 'https://github.com/drskai20/sk_astc_board';
const RELEASES_URL = 'https://github.com/drskai20/sk_astc_board/releases';
const CHECKOUT_URL = import.meta.env.VITE_CHECKOUT_URL || '';

export const PremierWebsiteView: React.FC<PremierWebsiteViewProps> = ({
  snapshot,
  membership,
  openModalSignal,
  onActivateLifetime,
  onResetMembership,
  onLaunchApp,
  onInstallPwa,
  onControlDevice,
  onSimulateDevice,
}) => {
  const [selectedDeviceId, setSelectedDeviceId] = useState<number>(snapshot.devices[0]?.id ?? 101);
  const [selectedPlatform, setSelectedPlatform] = useState<TargetPlatformId>('macos-arm64');
  const [licenseEmail, setLicenseEmail] = useState('');
  const [showLicenseModal, setShowLicenseModal] = useState(false);

  useEffect(() => {
    if (openModalSignal > 0) {
      setShowLicenseModal(true);
    }
  }, [openModalSignal]);

  const activeSpec = PLATFORMS.find((p) => p.id === selectedPlatform) ?? PLATFORMS[0];
  const selectedDevice =
    snapshot.devices.find((d) => d.id === selectedDeviceId) ?? snapshot.devices[0];
  const anomaly = selectedDevice
    ? calculateAnomalyScore(
        selectedDevice.temperature,
        selectedDevice.baselineTemperature,
        selectedDevice.thresholds,
        snapshot.historyByDevice[selectedDevice.id] ?? [],
      )
    : null;

  const isMember = membership.isLifetimeMember;

  const handleCompleteLifetimePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    onActivateLifetime(licenseEmail);
  };

  return (
    <div className="space-y-12 pb-10">
      {/* Premier 3D Hero + Real Device Control Console */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/55 p-6 shadow-2xl md:p-10">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              3D Cold-Chain Device Control • Free Live Viewing • $20 Premier Lifetime
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Real-Time 3D Control for{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
                2,500+ Cold-Chain Assets
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Prevent inventory spoilage, protect cold-chain margins, and track real-time thermal equipment in 3D. One-time visitors get <strong>free live telemetry access</strong>. Upgrade once to <strong>$20 Premier Lifetime</strong> to unlock all 6 apps, GitHub Releases, source repository, and native macOS Apple Silicon, Windows, Linux, Android & iOS builds.
            </p>

            {/* Primary Action Buttons: Solid & Glassmorphic */}
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onLaunchApp('telemetry')}
                className="btn-solid-cyan"
              >
                <Activity className="h-4 w-4" />
                Live Telemetry View (Free)
              </button>

              {isMember ? (
                <button
                  type="button"
                  onClick={() => onLaunchApp('overview')}
                  className="btn-solid-amber"
                >
                  <Crown className="h-4 w-4" />
                  Open All 6 Premier Apps
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLicenseModal(true)}
                  className="btn-solid-amber"
                >
                  <Crown className="h-4 w-4" />
                  Buy $20 Lifetime Member
                </button>
              )}

              {onInstallPwa && (
                <button type="button" onClick={onInstallPwa} className="btn-glass">
                  <Download className="h-4 w-4" />
                  Install Browser App
                </button>
              )}
            </div>

            {/* Business KPI Strip */}
            <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
              <div className="glass-card p-3">
                <div className="text-lg font-bold text-cyan-300">
                  {snapshot.metrics.complianceRate}%
                </div>
                <div className="text-slate-400">FDA / IFS Compliance</div>
              </div>
              <div className="glass-card p-3">
                <div className="text-lg font-bold text-emerald-400">
                  {snapshot.metrics.averageMttrHours} hrs
                </div>
                <div className="text-slate-400">Fleet MTTR Velocity</div>
              </div>
              <div className="glass-card p-3">
                <div className="text-lg font-bold text-amber-300">
                  {isMember ? 'UNLOCKED' : '$20 ONCE'}
                </div>
                <div className="text-slate-400">
                  {isMember ? 'Premier Lifetime' : 'Full Suite + Repo'}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive 3D Digital Twin + Live Hardware Control Deck */}
          <div className="space-y-3 lg:col-span-6">
            <Hero3DScene
              devices={snapshot.devices}
              selectedDeviceId={selectedDevice?.id ?? 101}
              onSelectDevice={(id) => setSelectedDeviceId(id)}
            />

            {selectedDevice && anomaly && (
              <div className="glass-card space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-cyan-400 uppercase">
                      Interactive 3D Device Control Deck
                    </div>
                    <div className="text-sm font-bold text-white">{selectedDevice.name}</div>
                  </div>
                  <select
                    value={selectedDevice.id}
                    onChange={(e) => setSelectedDeviceId(Number(e.target.value))}
                    className="rounded-lg border border-white/15 bg-slate-950/90 px-2.5 py-1.5 text-xs text-white"
                  >
                    {snapshot.devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.temperature.toFixed(1)}°C)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                    <div className="text-slate-400">Live Temp</div>
                    <div className="text-base font-bold text-cyan-300">
                      {selectedDevice.temperature.toFixed(1)}°C
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                    <div className="text-slate-400">Setpoint</div>
                    <div className="text-base font-bold text-white">
                      {selectedDevice.baselineTemperature.toFixed(1)}°C
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                    <div className="text-slate-400">AI Anomaly</div>
                    <div
                      className={`text-base font-bold ${
                        anomaly.deviationScore >= 50 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {anomaly.deviationScore}%
                    </div>
                  </div>
                </div>

                {/* Well-arranged Glassmorphic Hardware Control Buttons */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onControlDevice(selectedDevice.id, { type: 'setpoint_delta', delta: -0.5 })}
                    className="btn-glass-sm"
                  >
                    <Minus className="h-3.5 w-3.5 text-cyan-300" />
                    Cool -0.5°C
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlDevice(selectedDevice.id, { type: 'setpoint_delta', delta: 0.5 })}
                    className="btn-glass-sm"
                  >
                    <Plus className="h-3.5 w-3.5 text-amber-300" />
                    Warm +0.5°C
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlDevice(selectedDevice.id, { type: 'toggle_door' })}
                    className="btn-glass-sm"
                  >
                    <DoorOpen className="h-3.5 w-3.5 text-sky-300" />
                    {selectedDevice.doorOpen ? 'Close Door' : 'Test Door'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlDevice(selectedDevice.id, { type: 'toggle_power' })}
                    className="btn-glass-sm"
                  >
                    <Power className="h-3.5 w-3.5 text-emerald-300" />
                    {selectedDevice.status === 'active' ? 'Stop Unit' : 'Start Unit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSimulateDevice(selectedDevice.id, 'temp_high')}
                    className="btn-glass-sm border-rose-400/30 text-rose-200 hover:border-rose-400/60"
                  >
                    <Flame className="h-3.5 w-3.5 text-rose-400" />
                    Spike Test
                  </button>
                  <button
                    type="button"
                    onClick={() => onSimulateDevice(selectedDevice.id, 'recover')}
                    className="btn-glass-sm border-emerald-400/30 text-emerald-200 hover:border-emerald-400/60"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
                    Stabilize
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Relevant Visual Showcase Gallery */}
      <section className="space-y-5">
        <div>
          <div className="text-xs font-semibold tracking-wider text-cyan-400 uppercase">
            Cold-Chain Platform Visuals
          </div>
          <h2 className="mt-1 text-2xl font-bold text-white">
            Hardware-to-Cloud Architecture Built for Retail Scale
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              img: './images/coldchain-hub.jpg',
              tag: 'Multi-Site Fleet Visibility',
              title: 'Enterprise Distribution Hubs',
              desc: 'Monitor cold-storage corridors, robotic bays, and store fleets from one unified command deck.',
            },
            {
              img: './images/smart-chiller.jpg',
              tag: 'Live Device Control',
              title: 'Smart Refrigeration Units',
              desc: 'Adjust thermal setpoints, detect door-seal leaks, and score compressor drift in real time.',
            },
            {
              img: './images/multi-device-suite.jpg',
              tag: '$20 Lifetime Universal Suite',
              title: 'Apple Silicon, Windows & Mobile',
              desc: 'Run natively on M1–M4 Mac, Windows, Linux, Android, and iOS with instant telemetry sync.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="group glass-card overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40"
            >
              <div className="relative h-48 w-full overflow-hidden bg-slate-950">
                <img
                  src={item.img}
                  alt={item.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 rounded-full border border-white/15 bg-slate-950/75 px-2.5 py-1 text-[10px] font-semibold text-cyan-300 backdrop-blur-md">
                  {item.tag}
                </span>
              </div>
              <div className="p-5">
                <h3 className="text-base font-bold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Enterprise Business Tracking Pillars */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: TrendingUp,
            title: 'Shrinkage & Margin Protection',
            metric: 'Spoilage Guard',
            desc: 'Stop inventory loss before perishable dairy, meat, and frozen stock breach food-safety zones.',
          },
          {
            icon: Cpu,
            title: 'Predictive Asset Tracking',
            metric: 'AI Drift Engine',
            desc: 'Track compressor efficiency and thermal slope continuously across every retail zone.',
          },
          {
            icon: Award,
            title: 'SLA & Work Order Velocity',
            metric: 'CRM Automation',
            desc: 'Auto-dispatch field technicians on critical excursions with tracked MTTR SLAs.',
          },
          {
            icon: ShieldCheck,
            title: 'Regulatory Audit Ledger',
            metric: 'FDA & IFS v8',
            desc: 'Exportable timestamped compliance logs for every alarm acknowledgement and repair note.',
          },
        ].map((card) => (
          <div
            key={card.title}
            className="glass-card p-5 transition duration-200 hover:-translate-y-1 hover:border-cyan-500/35"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <card.icon className="h-5 w-5" />
            </div>
            <div className="text-[11px] font-semibold text-cyan-400 uppercase">{card.metric}</div>
            <h3 className="mt-1 text-base font-bold text-white">{card.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">{card.desc}</p>
          </div>
        ))}
      </section>

      {/* $20 Premier Lifetime Membership & Gated GitHub Releases / Repo Vault */}
      <section id="downloads" className="glass-card p-6 md:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200">
              <Crown className="h-3.5 w-3.5" />
              $20 Premier Lifetime Membership
            </div>
            <h2 className="text-2xl font-bold text-white">
              One-Time Visitor: Live Only.{' '}
              <span className="text-amber-300">$20 Lifetime: Everything Open.</span>
            </h2>
            <p className="text-sm text-slate-300">
              Browse the 3D website and monitor Live Telemetry free. Purchasing the{' '}
              <strong className="text-amber-300">$20 Premier Lifetime</strong> pass unlocks all 6 unified apps, multi-OS binary downloads, <strong>GitHub Releases</strong>, and the <strong>Open-Source Repo</strong>.
            </p>

            {/* Tier Comparison */}
            <div className="space-y-3">
              <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 text-xs">
                <div className="flex items-center justify-between font-semibold text-white">
                  <span>One-Time Free Visitor</span>
                  <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-cyan-300">$0</span>
                </div>
                <ul className="mt-2 space-y-1.5 text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    3D Digital Twin Website & Live Telemetry View only
                  </li>
                  <li className="flex items-center gap-2 text-slate-500">
                    <Lock className="h-3.5 w-3.5 text-amber-400" />
                    GitHub Releases, Repo & Fleet/Work-Order apps locked
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-amber-400/40 bg-amber-950/20 p-4 text-xs">
                <div className="flex items-center justify-between font-semibold text-amber-200">
                  <span>Premier Lifetime Member</span>
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 font-bold text-slate-950">
                    $20 Once
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5 text-slate-200">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-amber-300" />
                    Unlocks all 6 apps (Portal, Fleet, Live, Alerts, Orders, Audit)
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-amber-300" />
                    Opens GitHub Releases & Open-Source Repo access
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-amber-300" />
                    macOS Apple Silicon arm64, Windows, Linux, Android & iOS builds
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Platform Matrix + Gated Release/Repo Actions */}
          <div className="space-y-4 lg:col-span-7">
            <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Choose Target OS & Architecture
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PLATFORMS.map((p) => {
                const Icon = p.icon;
                const active = p.id === selectedPlatform;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlatform(p.id)}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left backdrop-blur-md transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 shadow-lg shadow-cyan-500/10'
                        : 'border-white/10 bg-white/5 hover:border-white/25'
                    }`}
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
                    <div>
                      <div className="text-sm font-semibold text-white">{p.name}</div>
                      <div className="text-[11px] text-cyan-300">{p.badge}</div>
                      <div className="text-[11px] text-slate-400">{p.chipset}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-5 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">Selected Installer Package</div>
                  <div className="text-base font-bold text-white">{activeSpec.name}</div>
                  <div className="font-mono text-xs text-cyan-300">{activeSpec.artifact}</div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    isMember
                      ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {isMember ? 'Lifetime Unlocked ✓' : '$20 Lifetime Required'}
                </span>
              </div>

              <p className="mt-2.5 text-xs text-slate-400">{activeSpec.installNote}</p>

              {/* Gated GitHub Releases & Open-Source Repo buttons */}
              <div className="mt-4 flex flex-wrap gap-2.5">
                {isMember ? (
                  <>
                    <a
                      href={RELEASES_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-solid-amber px-4 py-2 text-xs"
                    >
                      <Download className="h-4 w-4" />
                      GitHub Releases
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={REPO_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-solid-cyan px-4 py-2 text-xs"
                    >
                      Open-Source Repo
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onLaunchApp('overview')}
                      className="btn-glass-sm"
                    >
                      Open All 6 Apps
                    </button>
                    <button
                      type="button"
                      onClick={onResetMembership}
                      className="btn-glass-sm text-slate-400"
                    >
                      Lock (Preview Free)
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowLicenseModal(true)}
                      className="btn-solid-amber px-4 py-2 text-xs"
                    >
                      <KeyRound className="h-4 w-4" />
                      Buy $20 Lifetime Member
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLicenseModal(true)}
                      className="btn-glass-sm border-amber-400/30 text-amber-200"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      GitHub Releases ($20)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLicenseModal(true)}
                      className="btn-glass-sm border-amber-400/30 text-amber-200"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Open-Source Repo ($20)
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* $20 Premier Lifetime Purchase & Unlock Modal */}
      {showLicenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="glass-card w-full max-w-lg space-y-4 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase">
                  <Crown className="h-3.5 w-3.5" />
                  $20 Premier Lifetime Membership
                </div>
                <h3 className="mt-1 text-lg font-bold text-white">
                  Unlock All Apps, GitHub Releases & Source Repo
                </h3>
                <div className="font-mono text-xs text-cyan-300">{activeSpec.artifact}</div>
              </div>
              <button
                type="button"
                onClick={() => setShowLicenseModal(false)}
                className="btn-glass-sm"
              >
                Close
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              One-time free users can navigate Live View only. Unlocking the <strong>$20 Premier Lifetime Membership</strong> opens all 6 operations apps, <strong>GitHub Releases</strong>, the <strong>Open-Source Repo</strong>, and cross-platform builds for Apple Silicon macOS, Windows, Linux, Android, and iOS.
            </p>

            {CHECKOUT_URL ? (
              <a
                href={CHECKOUT_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-solid-amber w-full"
              >
                Proceed to $20 Lifetime Checkout
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <form onSubmit={handleCompleteLifetimePurchase} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Member Email for $20 Lifetime Activation
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="owner@company.com"
                    value={licenseEmail}
                    onChange={(e) => setLicenseEmail(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button type="submit" className="btn-solid-amber flex-1">
                    Activate $20 Premier Lifetime
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLicenseModal(false);
                      onLaunchApp('telemetry');
                    }}
                    className="btn-glass"
                  >
                    Stay in Free Live View
                  </button>
                </div>
              </form>
            )}

            {isMember && (
              <div className="space-y-2.5 rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-4 text-xs">
                <div className="font-semibold text-emerald-300">
                  Premier Lifetime Active • {membership.licenseKey}
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-solid-amber px-3 py-1.5 text-xs"
                  >
                    Open GitHub Releases
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-solid-cyan px-3 py-1.5 text-xs"
                  >
                    Open-Source Repo
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLicenseModal(false);
                      onLaunchApp('overview');
                    }}
                    className="btn-glass-sm"
                  >
                    Launch All 6 Apps
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
