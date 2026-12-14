import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Cpu,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Laptop,
  LockOpen,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Hero3DScene } from '../components/Hero3DScene';
import type { DashboardSnapshot } from '../shared/types';
import type { AppTab } from './OverviewPortalView';

interface PremierWebsiteViewProps {
  snapshot: DashboardSnapshot;
  onLaunchApp: (tab?: AppTab) => void;
  onInstallPwa: (() => Promise<void>) | null;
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
    installNote: 'Native Electron arm64 desktop app built via GitHub Actions on macOS runners.',
    icon: Cpu,
  },
  {
    id: 'windows',
    name: 'Windows Desktop',
    badge: 'Windows 10 / 11',
    chipset: 'x64 & arm64 (NSIS .exe)',
    artifact: 'SK-ASTC-Board-Setup-1.0.0.exe',
    installNote: 'Signed-ready NSIS installer and portable executable for retail workstations.',
    icon: Monitor,
  },
  {
    id: 'linux',
    name: 'Linux Desktop',
    badge: 'Ubuntu / Fedora / Debian',
    chipset: 'x64 & arm64 (AppImage / .deb)',
    artifact: 'SK-ASTC-Board-1.0.0.AppImage',
    installNote: 'Universal AppImage & Debian package for store kiosk and ops terminals.',
    icon: Laptop,
  },
  {
    id: 'android',
    name: 'Android Mobile & Tablet',
    badge: 'Android 10+',
    chipset: 'arm64-v8a APK + PWA',
    artifact: 'sk-astc-board-1.0.0-android.apk',
    installNote: 'Capacitor Android package or instant 1-tap Chrome PWA install.',
    icon: Smartphone,
  },
  {
    id: 'ios',
    name: 'iOS & iPadOS (Apple Silicon)',
    badge: 'iPhone / iPad A-Series & M-Series',
    chipset: 'arm64 Xcode / Safari PWA',
    artifact: 'sk-astc-board-1.0.0-ios-capacitor.zip',
    installNote: 'Installable iOS Home Screen PWA right now or build natively via Capacitor + Xcode.',
    icon: Smartphone,
  },
];

const REPO_URL = 'https://github.com/drskai20/sk_astc_board';
const RELEASES_URL = 'https://github.com/drskai20/sk_astc_board/releases';
const CHECKOUT_URL = import.meta.env.VITE_CHECKOUT_URL || '';

export const PremierWebsiteView: React.FC<PremierWebsiteViewProps> = ({
  snapshot,
  onLaunchApp,
  onInstallPwa,
}) => {
  const [selectedPlatform, setSelectedPlatform] = useState<TargetPlatformId>('macos-arm64');
  const [licenseEmail, setLicenseEmail] = useState('');
  const [issuedKey, setIssuedKey] = useState<string | null>(null);
  const [showLicenseModal, setShowLicenseModal] = useState(false);

  const activeSpec = PLATFORMS.find((p) => p.id === selectedPlatform) ?? PLATFORMS[0];

  const handleGeneratePreviewLicense = (e: React.FormEvent) => {
    e.preventDefault();
    const seed = (licenseEmail.trim() || 'enterprise@sk-astc.io').toUpperCase();
    const hash = Array.from(seed).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 999999, 104729);
    setIssuedKey(`SKASTC-LIFE20-${activeSpec.id.toUpperCase().slice(0, 4)}-${String(hash).padStart(6, '0')}`);
  };

  return (
    <div className="space-y-12 pb-8">
      {/* Premier 3D Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/50 p-6 shadow-2xl md:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Open-Source Cold-Chain Intelligence • Free Live Web Viewing • $20 Lifetime App Suite
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Autonomous Business Tracking for{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
                2,500+ Retail Locations
              </span>
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Protect perishable inventory revenue, eliminate manual temperature logs, and automate field technician dispatch. Explore the entire monitoring platform live in your browser at <strong>$0 cost</strong>, or unlock lifetime cross-platform installers for <strong>Apple Silicon macOS, Windows, Linux, Android, and iOS</strong> for a one-time <strong>$20</strong>.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onLaunchApp('overview')}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:-translate-y-0.5 hover:bg-cyan-400"
              >
                Launch Free Live Web App
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowLicenseModal(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-5 py-3 text-sm font-bold text-amber-200 transition hover:-translate-y-0.5 hover:bg-amber-500/25"
              >
                <Download className="h-4 w-4" />
                Download Apps — $20 Lifetime
              </button>

              {onInstallPwa && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm font-medium text-slate-200 hover:border-cyan-500/40"
                >
                  Install Browser PWA (Free)
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
                <div className="text-lg font-bold text-cyan-300">
                  {snapshot.metrics.complianceRate}%
                </div>
                <div className="text-slate-400">FDA / IFS Compliance</div>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
                <div className="text-lg font-bold text-emerald-400">
                  {snapshot.metrics.averageMttrHours} hrs
                </div>
                <div className="text-slate-400">Mean Time to Resolve</div>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
                <div className="text-lg font-bold text-white">$0 / $20</div>
                <div className="text-slate-400">Free Web / Lifetime Apps</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Hero3DScene devices={snapshot.devices} />
          </div>
        </div>
      </section>

      {/* Business Tracking & Value Pillars (3D Tilt Cards) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold tracking-wider text-cyan-400 uppercase">
              Enterprise Business Tracking
            </div>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Measurable Operational ROI Across Every Store
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onLaunchApp('telemetry')}
            className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            Inspect Live Telemetry Engine →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: TrendingUp,
              title: 'Shrinkage & Spoilage Prevention',
              metric: 'Real-Time Margin Guard',
              desc: 'Track temperature excursions second-by-second before dairy, meat, or frozen inventory crosses food-safety thresholds.',
            },
            {
              icon: Cpu,
              title: 'Predictive Asset Tracking',
              metric: 'AI Anomaly Scoring',
              desc: 'Continuously scores thermal drift against each compressor baseline to flag failing door seals and defrost cycles early.',
            },
            {
              icon: Award,
              title: 'SLA & Work Order Velocity',
              metric: 'CRM-Synced Dispatch',
              desc: 'Converts critical excursions into technician-assigned work orders automatically while tracking MTTR across regions.',
            },
            {
              icon: ShieldCheck,
              title: 'Regulatory Audit Readiness',
              metric: 'FDA 21 CFR & IFS v8',
              desc: 'Every alert acknowledgement, threshold calibration, and repair note is timestamped into an exportable CSV compliance ledger.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-500/40 hover:shadow-xl hover:shadow-cyan-500/10"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 transition group-hover:scale-105">
                <card.icon className="h-5 w-5" />
              </div>
              <div className="text-[11px] font-semibold text-cyan-400 uppercase">{card.metric}</div>
              <h3 className="mt-1 text-base font-bold text-white">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cross-Platform Apps & $20 Lifetime Download Matrix */}
      <section
        id="downloads"
        className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 md:p-8"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Globe className="h-3.5 w-3.5" />
              Published on Free Open-Source Infrastructure
            </div>
            <h2 className="text-2xl font-bold text-white">
              Free Live Web Access. $20 Lifetime Cross-Platform Downloads.
            </h2>
            <p className="text-sm text-slate-300">
              View, monitor, and test the unified platform online at no cost. Purchase a single{' '}
              <strong className="text-amber-300">$20 lifetime license</strong> for commercial offline installers and packaged builds across every desktop and mobile OS.
            </p>

            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-white">
                <LockOpen className="h-4 w-4 text-cyan-400" />
                Included in $0 Free Open-Source Web Edition
              </div>
              <ul className="space-y-1.5 text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Unlimited live web viewing & Edge PWA mode on GitHub Pages
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Full MIT-licensed source code on GitHub
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Self-hostable Express API, WebSocket & Docker Compose stack
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-amber-500/30 bg-amber-950/15 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-200">
                  $20 Lifetime Universal App License
                </span>
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                  One-Time $20
                </span>
              </div>
              <ul className="space-y-1.5 text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-amber-300" />
                  macOS Apple Silicon (M1–M4 `arm64` DMG), Windows & Linux installers
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-amber-300" />
                  Android APK & iOS Apple Silicon / iPadOS Capacitor build bundle
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-amber-300" />
                  Lifetime updates with zero recurring subscription fees
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Select Target OS & Chip Architecture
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
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                    }`}
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
                    <div>
                      <div className="text-sm font-semibold text-white">{p.name}</div>
                      <div className="text-[11px] text-cyan-300">{p.badge}</div>
                      <div className="text-[11px] text-slate-400">{p.chipset}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Platform Download Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">Selected Target Package</div>
                  <div className="text-base font-bold text-white">{activeSpec.name}</div>
                  <div className="font-mono text-xs text-cyan-300">{activeSpec.artifact}</div>
                </div>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200">
                  $20 Lifetime Download
                </span>
              </div>

              <p className="mt-2.5 text-xs text-slate-400">{activeSpec.installNote}</p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowLicenseModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <KeyRound className="h-4 w-4" />
                  Get $20 Lifetime License & Download
                </button>
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
                >
                  GitHub Releases
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
                >
                  Open-Source Repo
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* $20 Lifetime Download & License Modal */}
      {showLicenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-amber-300 uppercase">
                  $20 Lifetime Cross-Platform License
                </div>
                <h3 className="text-lg font-bold text-white">{activeSpec.name}</h3>
                <div className="font-mono text-xs text-cyan-300">{activeSpec.artifact}</div>
              </div>
              <button
                type="button"
                onClick={() => setShowLicenseModal(false)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              Live browser viewing is free forever. Commercial desktop and mobile binary installers (macOS Apple Silicon `arm64`, Windows, Linux, Android, iOS) use a one-time <strong>$20 lifetime license</strong>.
            </p>

            {CHECKOUT_URL ? (
              <a
                href={CHECKOUT_URL}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Proceed to $20 Lifetime Checkout
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <form onSubmit={handleGeneratePreviewLicense} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Business Email (for Lifetime Key Preview / GitHub Release Download)
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="ops@company.com"
                    value={licenseEmail}
                    onChange={(e) => setLicenseEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  Generate $20 Lifetime Evaluation Key
                </button>
              </form>
            )}

            {issuedKey && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 text-xs">
                <div className="font-semibold text-emerald-300">Lifetime Key Issued (Preview)</div>
                <div className="rounded bg-slate-950 px-2.5 py-1.5 font-mono text-cyan-300">
                  {issuedKey}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    Open GitHub Releases
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLicenseModal(false);
                      onLaunchApp('overview');
                    }}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
                  >
                    Continue in Free Live Web App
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
