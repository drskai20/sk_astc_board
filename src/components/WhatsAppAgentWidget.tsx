import React, { useState } from 'react';
import { ExternalLink, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import {
  buildWhatsAppUrl,
  loadOrders,
  type LifetimeMembershipState,
} from '../services/membership';

interface WhatsAppAgentWidgetProps {
  membership: LifetimeMembershipState;
  onOpenCheckout: () => void;
}

interface ChatMessage {
  id: number;
  sender: 'agent' | 'user';
  text: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  'How do I pay $20 via WhatsApp or free gateway?',
  'Track my $20 lifetime order',
  'Supported OS: Apple Silicon, Windows, Android, iOS?',
  'What is free vs $20 Premier Lifetime?',
];

function generateAgentReply(query: string, membership: LifetimeMembershipState): string {
  const q = query.toLowerCase();
  const orders = loadOrders();

  // Check if user pasted a specific order ID or asked to track order
  const orderMatch = query.toUpperCase().match(/ORD-LIFE20-[A-Z0-9-]+/);
  if (orderMatch) {
    const found = orders.find((o) => o.orderId === orderMatch[0]);
    if (found) {
      return `Order ${found.orderId}: Status is "${found.status.replaceAll('_', ' ')}", Payment Method: ${found.paymentMethod}, Target OS: ${found.platform}, Ref: ${found.transactionRef}.`;
    }
    return `Order ${orderMatch[0]} was not found in this browser's local tracker. Click "Send on WhatsApp" below so our team can verify your payment receipt immediately.`;
  }

  if (q.includes('track') || q.includes('order') || q.includes('status') || q.includes('receipt')) {
    if (orders.length > 0) {
      const latest = orders[0];
      return `Latest tracked order: ${latest.orderId} (${latest.status.replaceAll('_', ' ')}) for ${latest.platform} via ${latest.paymentMethod}. License: ${membership.isLifetimeMember ? membership.licenseKey : 'Pending unlock'}.`;
    }
    return 'No order recorded yet on this device. Open the $20 Lifetime Checkout to generate a tracked Order ID and send confirmation via WhatsApp Pay or Free Gateway.';
  }

  if (q.includes('whatsapp') || q.includes('pay') || q.includes('upi') || q.includes('gateway') || q.includes('buy')) {
    return 'You can buy the $20 Lifetime Pack with zero gateway fees using: (1) WhatsApp Pay receipt confirmation, (2) Instant UPI / Zero-Fee QR Pay, or (3) Free Hosted Checkout (Polar / GitHub Sponsors / PayPal.Me). Every payment generates an Order Tracking ID and sends a WhatsApp confirmation.';
  }

  if (q.includes('apple') || q.includes('silicon') || q.includes('mac') || q.includes('windows') || q.includes('android') || q.includes('ios') || q.includes('linux')) {
    return 'The $20 Lifetime Pack unlocks native Electron builds for macOS Apple Silicon (M1–M4 arm64 DMG), Windows (x64/arm64 .exe), Linux (AppImage/.deb), plus Capacitor mobile builds for Android (APK) and iOS/iPadOS Apple Silicon.';
  }

  if (q.includes('free') || q.includes('difference') || q.includes('unlock')) {
    return 'Free one-time visitors can explore the 3D Website and Live Telemetry View. $20 Premier Lifetime unlocks all 6 apps (Portal, Fleet, Live, Alerts, Work Orders, Compliance), GitHub Releases, and the Open-Source Repo.';
  }

  return `Thanks for reaching out! ${
    membership.isLifetimeMember
      ? `Your Premier Lifetime license (${membership.licenseKey}) is active.`
      : 'You can test Live Telemetry free or click "Open $20 Checkout" to pay via WhatsApp Pay / Free Gateway.'
  } You can also click "Send on WhatsApp" below for direct human support.`;
}

export const WhatsAppAgentWidget: React.FC<WhatsAppAgentWidgetProps> = ({
  membership,
  onOpenCheckout,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'agent',
      text: 'Hi! I am the SK ASTC WhatsApp Support & Payment Tracking Agent. Ask about the $20 Lifetime Pack, WhatsApp Pay, free gateways, or enter an Order ID (ORD-LIFE20-...) to track it.',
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
      text: generateAgentReply(clean, membership),
      timestamp: now,
    };
    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuery(input);
  };

  const lastUserQuery =
    [...messages].reverse().find((m) => m.sender === 'user')?.text ||
    'Hello SK ASTC Support, I have a question about the $20 Lifetime Pack.';
  const latestOrder = loadOrders()[0];
  const whatsappShareText = latestOrder
    ? `SK ASTC Board Query | Order: ${latestOrder.orderId} (${latestOrder.status}) | Message: ${lastUserQuery}`
    : `SK ASTC Board Query | ${lastUserQuery}`;

  return (
    <div className="fixed right-4 bottom-20 z-40 md:bottom-5">
      {open && (
        <div className="mb-3 flex h-[450px] w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-emerald-400/30 bg-slate-950/95 shadow-2xl shadow-emerald-950/50 backdrop-blur-xl sm:w-[370px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-emerald-600/25 to-cyan-600/20 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30">
                <MessageCircle className="h-5 w-5" />
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-300 ring-2 ring-slate-950" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">WhatsApp Support Agent</div>
                <div className="text-[10px] text-emerald-300">
                  Live Payment Tracking & Queries • Free Gateway
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Close WhatsApp Agent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 leading-relaxed ${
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

            {/* Quick Query Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuery(prompt)}
                  className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-200 transition hover:bg-emerald-500/20"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Action Bar: Checkout + Direct WhatsApp Handoff */}
          <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-slate-900/80 px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenCheckout();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
            >
              <Sparkles className="h-3 w-3" />
              $20 Checkout
            </button>
            <a
              href={buildWhatsAppUrl(whatsappShareText)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              Send on WhatsApp
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/10 bg-slate-950 p-2.5"
          >
            <input
              type="text"
              placeholder="Ask query or paste ORD-LIFE20-..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400/50 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 p-2 text-slate-950 transition hover:bg-emerald-400"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Glassmorphic WhatsApp Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2.5 rounded-full border border-emerald-400/40 bg-gradient-to-r from-emerald-500/90 to-teal-500/90 px-4 py-3 text-xs font-bold text-slate-950 shadow-xl shadow-emerald-500/30 backdrop-blur-md transition hover:-translate-y-0.5 hover:from-emerald-400 hover:to-teal-400"
      >
        <MessageCircle className="h-4 w-4" />
        <span>WhatsApp Agent</span>
        <span className="h-2 w-2 rounded-full bg-slate-950/80 animate-pulse" />
      </button>
    </div>
  );
};
