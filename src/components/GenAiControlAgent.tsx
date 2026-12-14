import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { answerWithControlAgent } from '../services/crmStore';
import {
  buildWhatsAppUrl,
  createTrackedOrder,
  loadOrders,
  type LifetimeMembershipState,
  type LifetimeOrderRecord,
  type PaymentMethod,
} from '../services/membership';
import type { DashboardSnapshot } from '../shared/types';
import { SocialShareBar } from './SocialShareBar';

interface GenAiControlAgentProps {
  snapshot: DashboardSnapshot;
  membership: LifetimeMembershipState;
  onActivateLifetime: (
    email: string,
    options?: {
      key?: string;
      orderId?: string;
      paymentMethod?: PaymentMethod;
      transactionRef?: string;
    },
  ) => void;
  onOpenFullCheckout: () => void;
}

type AgentTab = 'chat' | 'pay' | 'share';

interface ChatMessage {
  id: number;
  sender: 'agent' | 'user';
  text: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  'Check customer STR-TOR-001',
  'Live device temperatures?',
  'Open customer inconveniences?',
  'Track my $20 lifetime order',
];

function buildGenAiReply(
  query: string,
  snapshot: DashboardSnapshot,
  membership: LifetimeMembershipState,
): string {
  const q = query.toLowerCase();

  // Live telemetry / device query
  if (
    q.includes('temp') ||
    q.includes('device') ||
    q.includes('fridge') ||
    q.includes('chiller') ||
    q.includes('freezer') ||
    q.includes('alert') ||
    q.includes('alarm')
  ) {
    const summary = snapshot.devices
      .slice(0, 3)
      .map((d) => `${d.name}: ${d.temperature.toFixed(1)}°C (${d.status})`)
      .join(' | ');
    return `Live Telemetry (${snapshot.metrics.onlineDevices}/${snapshot.metrics.totalDevices} online, ${snapshot.metrics.activeAlarms} active alerts): ${summary}. You can control setpoints, door seals, and power directly from the sliced hardware showcase.`;
  }

  // Payment & order query
  if (q.includes('pay') || q.includes('whatsapp') || q.includes('20') || q.includes('buy') || q.includes('lifetime')) {
    return `Switch to the "Pay $20" tab right inside this GenAI Agent to complete $20 Lifetime payment via WhatsApp Pay or Free Gateway with live Order ID tracking. ${
      membership.isLifetimeMember
        ? `Your license (${membership.licenseKey}) is active!`
        : 'Unlocking opens all apps, GitHub Releases, and macOS Apple Silicon, Windows, Linux, Android & iOS installers.'
    }`;
  }

  if (q.includes('share') || q.includes('social')) {
    return 'Switch to the "Share" tab right inside this GenAI Agent to share the website across WhatsApp, X, LinkedIn, Facebook, Telegram, Instagram, YouTube, or Email with official icons.';
  }

  // CRM + Order + General Control Agent resolution
  return answerWithControlAgent(query);
}

export const GenAiControlAgent: React.FC<GenAiControlAgentProps> = ({
  snapshot,
  membership,
  onActivateLifetime,
  onOpenFullCheckout,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<AgentTab>('chat');
  const [input, setInput] = useState('');
  const [email, setEmail] = useState('');
  const [txRef, setTxRef] = useState('');
  const [activeOrder, setActiveOrder] = useState<LifetimeOrderRecord | null>(() => loadOrders()[0] ?? null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'agent',
      text: 'Hello! I am your unified GenAI Control Agent. Ask me anything about live devices, CRM customers, tickets (TKT-401), order tracking (ORD-LIFE20-...), $20 WhatsApp Payment, or social sharing.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const sendQuery = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = { id: Date.now(), sender: 'user', text: clean, timestamp: now };
    const replyMsg: ChatMessage = {
      id: Date.now() + 1,
      sender: 'agent',
      text: buildGenAiReply(clean, snapshot, membership),
      timestamp: now,
    };
    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuery(input);
  };

  const handleCreateWhatsAppOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const order = createTrackedOrder(email, 'All Platforms ($20 Lifetime)', 'whatsapp_pay', txRef);
    setActiveOrder(order);
  };

  const handleUnlockFromAgent = () => {
    const targetEmail = activeOrder?.email || email || 'member@sk-astc.io';
    onActivateLifetime(targetEmail, {
      orderId: activeOrder?.orderId,
      paymentMethod: 'whatsapp_pay',
      transactionRef: txRef || activeOrder?.transactionRef,
    });
    setActiveOrder(loadOrders()[0] ?? null);
  };

  const whatsappPaymentMsg = activeOrder
    ? `SK ASTC $20 Lifetime Order | Order: ${activeOrder.orderId} | Email: ${activeOrder.email} | Ref: ${txRef || activeOrder.transactionRef}`
    : `SK ASTC $20 Lifetime Payment Inquiry | Email: ${email || 'Not provided'}`;

  return (
    <div className="fixed right-4 bottom-20 z-40 md:bottom-5">
      {open && (
        <div className="mb-3 flex h-[480px] w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-cyan-400/35 bg-slate-950/95 shadow-2xl shadow-cyan-950/60 backdrop-blur-xl sm:w-[390px]">
          {/* Header */}
          <div className="preserve-dark flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-cyan-600/25 via-sky-600/20 to-indigo-600/25 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-sky-500 text-slate-950 shadow-lg shadow-cyan-500/30">
                <Bot className="h-5 w-5" />
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">GenAI Control Agent</div>
                <div className="text-[10px] text-cyan-300">
                  All-in-One Chat • WhatsApp Pay • Share
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
              aria-label="Close GenAI Control Agent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Unified Agent Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-slate-900/70 p-1.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                tab === 'chat'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Agent
            </button>
            <button
              type="button"
              onClick={() => setTab('pay')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                tab === 'pay'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              WhatsApp Pay
            </button>
            <button
              type="button"
              onClick={() => setTab('share')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                tab === 'share'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>

          {/* Tab 1: Ask Control Agent Chatbot */}
          {tab === 'chat' && (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3 py-2 leading-relaxed ${
                        m.sender === 'user'
                          ? 'bg-cyan-500 font-medium text-slate-950'
                          : 'border border-white/10 bg-white/5 text-slate-200'
                      }`}
                    >
                      {m.text}
                    </div>
                    <span className="mt-0.5 px-1 text-[10px] text-slate-500">{m.timestamp}</span>
                  </div>
                ))}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuery(prompt)}
                      className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 border-t border-white/10 bg-slate-950 p-2.5"
              >
                <input
                  type="text"
                  placeholder="Ask anything: device, CRM, order ID..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  className="flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-cyan-500 p-2 text-slate-950 transition hover:bg-cyan-400"
                  aria-label="Send query"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}

          {/* Tab 2: WhatsApp Payment & Order Tracking inside GenAI Agent */}
          {tab === 'pay' && (
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              <div className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-3">
                <div className="font-bold text-amber-200">$20 Premier Lifetime • Free Gateway</div>
                <p className="mt-1 text-slate-300">
                  Pay via WhatsApp Pay with instant Order ID tracking or open the full UPI/Gateway checkout.
                </p>
              </div>

              <form onSubmit={handleCreateWhatsAppOrder} className="space-y-2.5">
                <input
                  type="email"
                  required
                  placeholder="Your email for Lifetime key"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Payment / UTR Ref (optional)"
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button type="submit" className="btn-solid-amber py-2 text-xs">
                    Create Order ID
                  </button>
                  <a
                    href={buildWhatsAppUrl(whatsappPaymentMsg)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-glass-sm border-emerald-400/40 py-2 text-emerald-200"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp Pay
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </form>

              {activeOrder && (
                <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
                  <div className="flex justify-between">
                    <span className="font-mono font-bold text-white">{activeOrder.orderId}</span>
                    <span className="text-emerald-300 capitalize">
                      {activeOrder.status.replaceAll('_', ' ')}
                    </span>
                  </div>
                  {!membership.isLifetimeMember && (
                    <button
                      type="button"
                      onClick={handleUnlockFromAgent}
                      className="btn-solid-cyan w-full py-2 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Receipt & Unlock All
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenFullCheckout();
                }}
                className="btn-glass-sm w-full py-2"
              >
                Open Full UPI QR / Free Gateway Modal
              </button>
            </div>
          )}

          {/* Tab 3: Social Sharing inside GenAI Agent */}
          {tab === 'share' && (
            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              <div>
                <div className="font-bold text-white">Share Website Across Social Media</div>
                <p className="mt-1 text-slate-400">
                  Share the live SK ASTC Board platform directly using official social icons below.
                </p>
              </div>
              <SocialShareBar />
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-[11px] text-slate-300">
                Live URL: <span className="font-mono text-cyan-300">https://drskai20.github.io/sk_astc_board/</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Single Unified GenAI Control Agent Launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2.5 rounded-full border border-cyan-400/45 bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-3 text-xs font-bold text-slate-950 shadow-xl shadow-cyan-500/30 backdrop-blur-md transition hover:-translate-y-0.5 hover:from-cyan-300 hover:to-sky-400"
      >
        <Bot className="h-4 w-4" />
        <span>Ask GenAI Agent</span>
        <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
      </button>
    </div>
  );
};
