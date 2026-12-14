import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  HeartPulse,
  MessageCircle,
  Plus,
  Search,
  Send,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  addCrmCustomer,
  answerWithControlAgent,
  computeCrmAnalytics,
  createCrmTicket,
  loadCrmState,
  resolveCrmTicket,
  type CrmAnalyticsMode,
  type CustomerTier,
  type TicketCategory,
  type TicketPriority,
} from '../services/crmStore';
import { buildWhatsAppUrl } from '../services/membership';

export const CustomerCrmView: React.FC = () => {
  const [crm, setCrm] = useState(() => loadCrmState());
  const [analyticsMode, setAnalyticsMode] = useState<CrmAnalyticsMode>('health');
  const [searchQuery, setSearchQuery] = useState('');
  const [agentInput, setAgentInput] = useState('');
  const [agentHistory, setAgentHistory] = useState<Array<{ q: string; a: string }>>([
    {
      q: 'Summarize customer health & open inconveniences',
      a: answerWithControlAgent('open'),
    },
  ]);

  // Add Customer form state
  const [custName, setCustName] = useState('');
  const [custCompany, setCustCompany] = useState('');
  const [custStoreCode, setCustStoreCode] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custTier, setCustTier] = useState<CustomerTier>('Premier Lifetime');

  // Log Inconvenience form state
  const [ticketCustomerId, setTicketCustomerId] = useState(crm.customers[0]?.id ?? 'CUST-101');
  const [ticketCategory, setTicketCategory] = useState<TicketCategory>('Cold-Chain Excursion');
  const [ticketPriority, setTicketPriority] = useState<TicketPriority>('high');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDetails, setTicketDetails] = useState('');
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});

  const analytics = computeCrmAnalytics(crm);

  const filteredCustomers = crm.customers.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.storeCode.toLowerCase().includes(q)
    );
  });

  const handleAskAgent = (e: React.FormEvent) => {
    e.preventDefault();
    const q = agentInput.trim();
    if (!q) return;
    const a = answerWithControlAgent(q);
    setAgentHistory((prev) => [{ q, a }, ...prev]);
    setAgentInput('');
  };

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custEmail.trim()) return;
    const next = addCrmCustomer({
      name: custName,
      company: custCompany,
      storeCode: custStoreCode,
      email: custEmail,
      phone: custPhone,
      tier: custTier,
      region: 'North America',
    });
    setCrm(next);
    setCustName('');
    setCustCompany('');
    setCustStoreCode('');
    setCustEmail('');
    setCustPhone('');
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim()) return;
    const next = createCrmTicket({
      customerId: ticketCustomerId,
      category: ticketCategory,
      priority: ticketPriority,
      subject: ticketSubject,
      inconvenienceDetails:
        ticketDetails.trim() || 'Customer reported issue requiring One-Control Agent follow-up.',
    });
    setCrm(next);
    setTicketSubject('');
    setTicketDetails('');
  };

  const handleResolveTicket = (ticketId: string) => {
    const next = resolveCrmTicket(ticketId, resolutionDrafts[ticketId] || '');
    setCrm(next);
  };

  return (
    <div className="space-y-6">
      {/* Header + 4 Advanced CRM Analytics Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            Customer CRM, Inconvenience Desk & Advanced Analytics
          </h2>
          <p className="text-sm text-slate-400">
            Dedicated customer relationship hub with One-Control Agent answers and 4 analytics modes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'health' as CrmAnalyticsMode, label: 'Health & Retention', icon: HeartPulse },
            { id: 'sla' as CrmAnalyticsMode, label: 'SLA & Inconvenience', icon: Clock },
            { id: 'revenue' as CrmAnalyticsMode, label: 'Revenue & Lifetime', icon: TrendingUp },
            { id: 'agent' as CrmAnalyticsMode, label: 'Agent & CSAT', icon: BarChart3 },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAnalyticsMode(m.id)}
              className={
                analyticsMode === m.id
                  ? 'btn-solid-cyan px-3.5 py-2 text-xs'
                  : 'btn-glass-sm'
              }
            >
              <m.icon className="h-3.5 w-3.5" />
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>CRM Customers</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{analytics.totalCustomers}</div>
          <div className="mt-1 text-xs text-emerald-400">
            {analytics.tierBreakdown['Premier Lifetime']} Premier Lifetime accounts
          </div>
        </div>

        <div className="glass-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Inconveniences</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{analytics.openTickets}</div>
          <div className="mt-1 text-xs text-slate-400">
            {analytics.resolvedTickets} resolved • Avg reply {analytics.avgResponseMins}m
          </div>
        </div>

        <div className="glass-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Customer Health & CSAT</span>
            <HeartPulse className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">
            {analytics.avgHealthScore}% / {analytics.avgCsat}%
          </div>
          <div className="mt-1 text-xs text-slate-400">SLA Met: {analytics.slaCompliance}%</div>
        </div>

        <div className="glass-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tracked CRM LTV</span>
            <TrendingUp className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-300">${analytics.totalLtvUsd}</div>
          <div className="mt-1 text-xs text-slate-400">
            {analytics.ordersCount} tracked gateway orders
          </div>
        </div>
      </section>

      {/* Advanced CRM Analytics Mode Panel + One-Control Agent Console */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Active Analytics Mode Visualization */}
        <div className="glass-card flex flex-col justify-between space-y-4 p-5 lg:col-span-6">
          <div>
            <div className="text-xs font-semibold text-cyan-400 uppercase">
              Active Analytics Mode: {analyticsMode.toUpperCase()}
            </div>
            <h3 className="mt-1 text-base font-bold text-white">
              {analyticsMode === 'health' && 'Customer Account Health & Tier Retention'}
              {analyticsMode === 'sla' && 'Inconvenience Category Distribution & SLA Speed'}
              {analyticsMode === 'revenue' && 'Lifetime Conversion & Order Pipeline'}
              {analyticsMode === 'agent' && 'One-Control Agent Resolution Efficiency'}
            </h3>
          </div>

          {analyticsMode === 'health' && (
            <div className="space-y-3">
              {crm.customers.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-white">
                      {c.name} ({c.tier})
                    </span>
                    <span className="text-cyan-300">{c.healthScore}% Health</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        c.healthScore >= 85
                          ? 'bg-emerald-400'
                          : c.healthScore >= 70
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                      }`}
                      style={{ width: `${c.healthScore}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {analyticsMode === 'sla' && (
            <div className="space-y-3">
              {Object.entries(analytics.categoryCounts).map(([cat, count]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-200">{cat}</span>
                    <span className="font-semibold text-cyan-300">{count} tickets</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-cyan-400"
                      style={{ width: `${Math.min(100, count * 35)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {analyticsMode === 'revenue' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
                <div className="text-slate-400">Premier Lifetime</div>
                <div className="mt-1 text-xl font-bold text-amber-300">
                  {analytics.tierBreakdown['Premier Lifetime']}
                </div>
                <div className="text-slate-400">$20 once</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
                <div className="text-slate-400">Enterprise Fleet</div>
                <div className="mt-1 text-xl font-bold text-cyan-300">
                  {analytics.tierBreakdown.Enterprise}
                </div>
                <div className="text-slate-400">Multi-store</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
                <div className="text-slate-400">Free Live Leads</div>
                <div className="mt-1 text-xl font-bold text-emerald-400">
                  {analytics.tierBreakdown['Free Live']}
                </div>
                <div className="text-slate-400">Upgrade funnel</div>
              </div>
            </div>
          )}

          {analyticsMode === 'agent' && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                <div className="text-slate-400">First-Contact Resolution</div>
                <div className="mt-1 text-2xl font-bold text-emerald-400">
                  {analytics.resolutionRate}%
                </div>
                <div className="mt-1 text-slate-400">Handled by One-Control Agent</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                <div className="text-slate-400">Average CSAT Score</div>
                <div className="mt-1 text-2xl font-bold text-cyan-300">{analytics.avgCsat}%</div>
                <div className="mt-1 text-slate-400">Post-resolution feedback</div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
            <span>Real-time CRM telemetry synced</span>
            <span className="font-semibold text-emerald-400">SLA Target: 99%</span>
          </div>
        </div>

        {/* One-Control Agent That Answers All Customer Details */}
        <div className="glass-card flex flex-col justify-between space-y-4 p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">One-Control Customer Agent</h3>
                <p className="text-[11px] text-slate-400">
                  Answers all customer profiles, tickets, order tracking & SLA metrics instantly
                </p>
              </div>
            </div>
          </div>

          <div className="max-h-44 space-y-2 overflow-y-auto pr-1 text-xs">
            {agentHistory.map((item, idx) => (
              <div
                key={`${item.q}-${idx}`}
                className="space-y-1 rounded-xl border border-white/10 bg-slate-950/65 p-3"
              >
                <div className="font-semibold text-cyan-300">Q: {item.q}</div>
                <div className="text-slate-200">{item.a}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAskAgent} className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Ask customer name, STR-TOR-001, TKT-401, or ORD-LIFE20-..."
              value={agentInput}
              onChange={(e) => setAgentInput(e.target.value)}
              className="min-w-[220px] flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <button type="submit" className="btn-solid-cyan px-4 py-2 text-xs">
              <Send className="h-3.5 w-3.5" />
              Ask Control Agent
            </button>
          </form>
        </div>
      </section>

      {/* Customer Directory + Inconvenience Resolution Queue */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Customer Directory & Add Customer */}
        <div className="glass-card flex flex-col justify-between space-y-4 p-5 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Customer Directory ({filteredCustomers.length})
              </h3>
              <div className="relative">
                <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search customer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-40 rounded-lg border border-white/15 bg-slate-950 py-1.5 pr-2.5 pl-8 text-xs text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {filteredCustomers.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-white/10 bg-slate-950/65 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{c.name}</span>
                    <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                      {c.tier}
                    </span>
                  </div>
                  <div className="mt-0.5 text-slate-400">
                    {c.company} • {c.storeCode}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
                    <span>{c.email}</span>
                    <span className="text-emerald-400">Health {c.healthScore}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Add Customer Form */}
          <form onSubmit={handleAddCustomer} className="space-y-2.5 border-t border-white/10 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <UserPlus className="h-3.5 w-3.5 text-cyan-400" />
              Add CRM Customer
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Customer Name"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Company / Store"
                value={custCompany}
                onChange={(e) => setCustCompany(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <select
                value={custTier}
                onChange={(e) => setCustTier(e.target.value as CustomerTier)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Premier Lifetime">Premier Lifetime ($20)</option>
                <option value="Enterprise">Enterprise</option>
                <option value="Free Live">Free Live</option>
              </select>
            </div>
            <button type="submit" className="btn-glass-sm w-full py-2">
              <Plus className="h-3.5 w-3.5" />
              Add Customer to CRM
            </button>
          </form>
        </div>

        {/* Right: Customer Inconvenience Queue & Resolution Desk */}
        <div className="glass-card flex flex-col justify-between space-y-4 p-5 lg:col-span-7">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white">
              Customer Inconveniences & Resolution Desk ({crm.tickets.length})
            </h3>

            <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
              {crm.tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-white/10 bg-slate-950/65 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-cyan-300">{t.id}</span>
                      <span className="font-semibold text-white">{t.subject}</span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        t.status === 'resolved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="mt-1 text-slate-400">
                    {t.customerName} ({t.customerEmail}) • {t.category} • Priority: {t.priority}
                  </div>
                  <p className="mt-1.5 text-slate-300">{t.inconvenienceDetails}</p>

                  {t.status !== 'resolved' ? (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-2.5">
                      <input
                        type="text"
                        placeholder="Agent resolution note for customer..."
                        value={resolutionDrafts[t.id] ?? ''}
                        onChange={(e) =>
                          setResolutionDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        className="min-w-[200px] flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleResolveTicket(t.id)}
                        className="btn-solid-cyan px-3 py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                      <a
                        href={buildWhatsAppUrl(
                          `CRM Update (${t.id}) for ${t.customerName}: ${resolutionDrafts[t.id] || 'Our Control Agent is resolving your issue now.'}`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-glass-sm border-emerald-400/35 text-emerald-200"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : (
                    <div className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-2.5 py-1.5 text-emerald-200">
                      <strong>Resolved:</strong> {t.agentResolution}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Log New Customer Inconvenience */}
          <form onSubmit={handleCreateTicket} className="space-y-2.5 border-t border-white/10 pt-4">
            <div className="text-xs font-semibold text-white">Log New Customer Inconvenience</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={ticketCustomerId}
                onChange={(e) => setTicketCustomerId(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {crm.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.storeCode})
                  </option>
                ))}
              </select>
              <select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as TicketCategory)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Cold-Chain Excursion">Cold-Chain Excursion</option>
                <option value="Payment & Order Tracking">Payment & Order Tracking</option>
                <option value="App Install (Mac/Win/Mobile)">App Install (Mac/Win/Mobile)</option>
                <option value="Sensor Calibration">Sensor Calibration</option>
                <option value="Account & Onboarding">Account & Onboarding</option>
              </select>
              <select
                value={ticketPriority}
                onChange={(e) => setTicketPriority(e.target.value as TicketPriority)}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                placeholder="Customer inconvenience summary..."
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <button type="submit" className="btn-solid-amber px-4 py-1.5 text-xs">
                Log Inconvenience
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};
