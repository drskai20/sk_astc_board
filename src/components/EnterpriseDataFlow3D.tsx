import React, { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Crown,
  Database,
  Headset,
  Radio,
  ShieldCheck,
} from 'lucide-react';

interface EnterpriseDataFlow3DProps {
  isLifetimeMember: boolean;
  onOpenTelemetry: () => void;
  onOpenCrm: () => void;
  onOpenCheckout: () => void;
}

interface FlowStage {
  step: string;
  title: string;
  subtitle: string;
  requiredInputs: string;
  protocol: string;
  payloadExample: string;
  ctaLabel: string;
  icon: React.FC<{ className?: string }>;
}

const STAGES: FlowStage[] = [
  {
    step: '01',
    title: 'Connect Store & Sensor Identifiers',
    subtitle: 'Register retail locations, equipment serials, and thermal probe baselines.',
    requiredInputs: 'Store Code (STR-...), Unit Type, Serial Number, Baseline °C',
    protocol: 'POST /api/v1/devices • MQTT / Modbus Bridge',
    payloadExample:
      '{ "storeId": 1, "name": "Walk-in Freezer A", "type": "freezer", "unitType": "full" }',
    ctaLabel: 'Inspect Live Telemetry',
    icon: Database,
  },
  {
    step: '02',
    title: 'Stream Real-Time Telemetry & Thresholds',
    subtitle: 'Feed 5-second temperature, humidity, and door-seal states into the board.',
    requiredInputs: 'Temperature (°C), Humidity (%), Door State, High/Low Limits',
    protocol: 'WS /ws/temperature • SSE /api/v1/stream',
    payloadExample:
      '{ "deviceId": 101, "temperature": 2.1, "humidity": 64, "doorOpen": false }',
    ctaLabel: 'Open Live Stream',
    icon: Radio,
  },
  {
    step: '03',
    title: 'Sync Customer CRM & GenAI Resolution',
    subtitle: 'Route excursions & customer inconveniences to the One-Control GenAI Agent.',
    requiredInputs: 'Customer Email, Store Code, SLA Priority, Issue Category',
    protocol: 'Customer CRM Engine • WhatsApp Receipt Tracking',
    payloadExample:
      '{ "customerId": "CUST-101", "storeCode": "STR-TOR-001", "priority": "high" }',
    ctaLabel: 'Launch Customer CRM',
    icon: Headset,
  },
  {
    step: '04',
    title: 'Activate $20 Enterprise Lifetime Fleet',
    subtitle: 'Deploy macOS Apple Silicon, Windows, Linux, Android & iOS apps + compliance exports.',
    requiredInputs: 'Buyer Email, Free-Gateway / WhatsApp Pay Order ID',
    protocol: 'HMAC-SHA256 License • FDA 21 CFR Part 11 CSV Ledger',
    payloadExample:
      '{ "orderId": "ORD-LIFE20-8421", "tier": "Premier Lifetime", "status": "verified" }',
    ctaLabel: 'Purchase $20 Lifetime',
    icon: Crown,
  },
];

export const EnterpriseDataFlow3D: React.FC<EnterpriseDataFlow3DProps> = ({
  isLifetimeMember,
  onOpenTelemetry,
  onOpenCrm,
  onOpenCheckout,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const active = STAGES[selectedIdx] ?? STAGES[0];

  const handleStageAction = (idx: number) => {
    if (idx === 0 || idx === 1) {
      onOpenTelemetry();
      return;
    }
    if (idx === 2) {
      onOpenCrm();
      return;
    }
    onOpenCheckout();
  };

  return (
    <section className="glass-card space-y-6 p-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cyan-400 uppercase">
            <Cpu className="h-3.5 w-3.5" />
            Enterprise Onboarding & Data Connection Track
          </div>
          <h2 className="mt-1 text-2xl font-bold text-white">
            4-Stage Production Pipeline to Connect Your Data
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          TLS 1.3 • HMAC-SHA256 JWT • FDA 21 CFR Part 11 Ready
        </div>
      </div>

      {/* 3D Perspective Stepped Flow Track */}
      <div
        className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-4"
        style={{ perspective: '1200px' }}
      >
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isSelected = idx === selectedIdx;
          return (
            <button
              key={stage.step}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              style={{
                transform: isSelected
                  ? 'translateY(-6px) rotateX(2deg) scale(1.01)'
                  : 'rotateX(4deg)',
                transformStyle: 'preserve-3d',
              }}
              className={`relative flex h-full flex-col justify-between rounded-2xl border p-5 text-left transition duration-300 ${
                isSelected
                  ? 'border-cyan-400 bg-gradient-to-b from-cyan-500/15 to-slate-950/90 shadow-2xl shadow-cyan-500/20'
                  : 'border-white/10 bg-slate-950/70 hover:-translate-y-1 hover:border-cyan-400/40'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
                    STAGE {stage.step}
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-cyan-300">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <h3 className="mt-3 text-base font-bold text-white">{stage.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{stage.subtitle}</p>
              </div>

              <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-300">
                <div className="font-semibold text-cyan-300">Required Data:</div>
                <div className="mt-0.5 text-slate-400">{stage.requiredInputs}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Stage Live Connection Blueprint */}
      <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-white/10 bg-slate-950/80 p-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-bold text-cyan-300">STAGE {active.step}</span>
            <span className="text-slate-400">•</span>
            <span className="font-mono text-emerald-300">{active.protocol}</span>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-slate-900/90 p-3 font-mono text-xs text-cyan-200">
            {active.payloadExample}
          </pre>
        </div>

        <div className="flex flex-col gap-2 lg:col-span-4 lg:items-end">
          <button
            type="button"
            onClick={() => handleStageAction(selectedIdx)}
            className={
              selectedIdx === 3 && !isLifetimeMember
                ? 'btn-solid-amber w-full lg:w-auto'
                : 'btn-solid-cyan w-full lg:w-auto'
            }
          >
            <span>
              {selectedIdx === 3 && isLifetimeMember ? 'Premier Lifetime Active ✓' : active.ctaLabel}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <span className="text-[11px] text-slate-400">
            Click any stage above to inspect integration schema
          </span>
        </div>
      </div>
    </section>
  );
};
