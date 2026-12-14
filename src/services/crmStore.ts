import { loadOrders } from './membership';

export type CustomerTier = 'Premier Lifetime' | 'Enterprise' | 'Free Live';
export type TicketCategory =
  | 'Cold-Chain Excursion'
  | 'Payment & Order Tracking'
  | 'App Install (Mac/Win/Mobile)'
  | 'Sensor Calibration'
  | 'Account & Onboarding';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_review' | 'resolved';
export type CrmAnalyticsMode = 'health' | 'sla' | 'revenue' | 'agent';

export interface CrmCustomer {
  id: string;
  name: string;
  company: string;
  storeCode: string;
  email: string;
  phone: string;
  tier: CustomerTier;
  lifetimeValueUsd: number;
  healthScore: number;
  csatScore: number;
  region: string;
  lastContactAt: string;
}

export interface CrmTicket {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  inconvenienceDetails: string;
  assignedAgent: string;
  agentResolution: string | null;
  responseMinutes: number;
  createdAt: string;
  resolvedAt: string | null;
}

interface CrmState {
  customers: CrmCustomer[];
  tickets: CrmTicket[];
}

const CRM_STORAGE_KEY = 'sk_astc_customer_crm_v1';

function createSeedCrmState(): CrmState {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60 * 1000).toISOString();

  const customers: CrmCustomer[] = [
    {
      id: 'CUST-101',
      name: 'Elena Rostova',
      company: 'FreshMart Ontario Group',
      storeCode: 'STR-TOR-001',
      email: 'elena@freshmart-on.ca',
      phone: '+1-416-555-0142',
      tier: 'Premier Lifetime',
      lifetimeValueUsd: 20,
      healthScore: 94,
      csatScore: 98,
      region: 'Toronto, ON',
      lastContactAt: iso(25),
    },
    {
      id: 'CUST-102',
      name: 'Marcus Chen',
      company: 'Pacific Cold Grocers',
      storeCode: 'STR-MKM-014',
      email: 'mchen@pacificcold.com',
      phone: '+1-905-555-0188',
      tier: 'Enterprise',
      lifetimeValueUsd: 240,
      healthScore: 76,
      csatScore: 89,
      region: 'Markham, ON',
      lastContactAt: iso(48),
    },
    {
      id: 'CUST-103',
      name: 'Priya Nair',
      company: 'Metro Dairy & Deli Co.',
      storeCode: 'STR-MTL-108',
      email: 'priya@metrodairy.ca',
      phone: '+1-514-555-0163',
      tier: 'Premier Lifetime',
      lifetimeValueUsd: 20,
      healthScore: 97,
      csatScore: 99,
      region: 'Montreal, QC',
      lastContactAt: iso(110),
    },
    {
      id: 'CUST-104',
      name: 'Daniel Vance',
      company: 'Vaughan Logistics Depot',
      storeCode: 'STR-VGN-029',
      email: 'dvance@vaughandepot.com',
      phone: '+1-647-555-0194',
      tier: 'Free Live',
      lifetimeValueUsd: 0,
      healthScore: 68,
      csatScore: 84,
      region: 'Vaughan, ON',
      lastContactAt: iso(165),
    },
  ];

  const tickets: CrmTicket[] = [
    {
      id: 'TKT-401',
      customerId: 'CUST-102',
      customerName: 'Marcus Chen',
      customerEmail: 'mchen@pacificcold.com',
      category: 'Cold-Chain Excursion',
      priority: 'urgent',
      status: 'open',
      subject: 'Dairy Display Case #3 reading 6.8°C after restock',
      inconvenienceDetails:
        'Store manager noticed warming trend during morning delivery and needs immediate calibration guidance & technician SLA confirmation.',
      assignedAgent: 'One-Control AI + Dispatch Desk',
      agentResolution: null,
      responseMinutes: 4,
      createdAt: iso(18),
      resolvedAt: null,
    },
    {
      id: 'TKT-402',
      customerId: 'CUST-104',
      customerName: 'Daniel Vance',
      customerEmail: 'dvance@vaughandepot.com',
      category: 'App Install (Mac/Win/Mobile)',
      priority: 'high',
      status: 'in_review',
      subject: 'Needs Apple Silicon M3 Mac DMG & WhatsApp Pay receipt check',
      inconvenienceDetails:
        'Customer attempted free live view and wants to upgrade to $20 Premier Lifetime for Apple Silicon Mac + Android APK.',
      assignedAgent: 'One-Control Concierge Agent',
      agentResolution: 'Order tracking prepared; awaiting WhatsApp receipt verification.',
      responseMinutes: 3,
      createdAt: iso(42),
      resolvedAt: null,
    },
    {
      id: 'TKT-403',
      customerId: 'CUST-101',
      customerName: 'Elena Rostova',
      customerEmail: 'elena@freshmart-on.ca',
      category: 'Sensor Calibration',
      priority: 'medium',
      status: 'resolved',
      subject: 'Door reed sensor false alert on Chiller #1',
      inconvenienceDetails: 'Door alert triggered briefly during night audit.',
      assignedAgent: 'One-Control Concierge Agent',
      agentResolution:
        'Recalibrated dwell threshold to 90s and confirmed 2.1°C nominal operation. FDA audit log updated.',
      responseMinutes: 6,
      createdAt: iso(240),
      resolvedAt: iso(215),
    },
  ];

  return { customers, tickets };
}

export function loadCrmState(): CrmState {
  try {
    const raw = localStorage.getItem(CRM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CrmState;
      if (Array.isArray(parsed.customers) && Array.isArray(parsed.tickets)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const seed = createSeedCrmState();
  saveCrmState(seed);
  return seed;
}

export function saveCrmState(state: CrmState): void {
  try {
    localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function addCrmCustomer(input: {
  name: string;
  company: string;
  storeCode: string;
  email: string;
  phone: string;
  tier: CustomerTier;
  region: string;
}): CrmState {
  const state = loadCrmState();
  const id = `CUST-${105 + state.customers.length}`;
  const customer: CrmCustomer = {
    id,
    name: input.name.trim(),
    company: input.company.trim() || 'Independent Retail Store',
    storeCode: input.storeCode.trim() || 'STR-NEW-001',
    email: input.email.trim(),
    phone: input.phone.trim() || '+1-000-000-0000',
    tier: input.tier,
    lifetimeValueUsd: input.tier === 'Premier Lifetime' ? 20 : input.tier === 'Enterprise' ? 120 : 0,
    healthScore: 92,
    csatScore: 95,
    region: input.region.trim() || 'North America',
    lastContactAt: new Date().toISOString(),
  };
  const next = { ...state, customers: [customer, ...state.customers] };
  saveCrmState(next);
  return next;
}

export function createCrmTicket(input: {
  customerId: string;
  category: TicketCategory;
  priority: TicketPriority;
  subject: string;
  inconvenienceDetails: string;
}): CrmState {
  const state = loadCrmState();
  const customer = state.customers.find((c) => c.id === input.customerId) ?? state.customers[0];
  const id = `TKT-${404 + state.tickets.length}`;
  const ticket: CrmTicket = {
    id,
    customerId: customer.id,
    customerName: customer.name,
    customerEmail: customer.email,
    category: input.category,
    priority: input.priority,
    status: 'open',
    subject: input.subject.trim(),
    inconvenienceDetails: input.inconvenienceDetails.trim(),
    assignedAgent: 'One-Control Concierge Agent',
    agentResolution: null,
    responseMinutes: 2,
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
  customer.lastContactAt = ticket.createdAt;
  customer.healthScore = Math.max(55, customer.healthScore - 4);
  const next = { ...state, tickets: [ticket, ...state.tickets] };
  saveCrmState(next);
  return next;
}

export function resolveCrmTicket(ticketId: string, resolutionText: string): CrmState {
  const state = loadCrmState();
  const ticket = state.tickets.find((t) => t.id === ticketId);
  if (!ticket) return state;

  ticket.status = 'resolved';
  ticket.agentResolution =
    resolutionText.trim() ||
    'Resolved via One-Control Agent: verified telemetry stability, updated customer guidance, and logged compliance receipt.';
  ticket.resolvedAt = new Date().toISOString();

  const customer = state.customers.find((c) => c.id === ticket.customerId);
  if (customer) {
    customer.healthScore = Math.min(100, customer.healthScore + 8);
    customer.csatScore = Math.min(100, customer.csatScore + 3);
    customer.lastContactAt = ticket.resolvedAt;
  }

  saveCrmState(state);
  return state;
}

export function answerWithControlAgent(query: string): string {
  const state = loadCrmState();
  const orders = loadOrders();
  const q = query.trim().toLowerCase();

  // Direct customer lookup by ID, name, email, or store code
  const matchedCustomer = state.customers.find(
    (c) =>
      q.includes(c.id.toLowerCase()) ||
      q.includes(c.name.toLowerCase()) ||
      q.includes(c.email.toLowerCase()) ||
      q.includes(c.storeCode.toLowerCase()),
  );

  if (matchedCustomer) {
    const custTickets = state.tickets.filter((t) => t.customerId === matchedCustomer.id);
    const openCount = custTickets.filter((t) => t.status !== 'resolved').length;
    return `${matchedCustomer.name} (${matchedCustomer.company}, ${matchedCustomer.storeCode}) • Tier: ${matchedCustomer.tier} • Health: ${matchedCustomer.healthScore}% • CSAT: ${matchedCustomer.csatScore}% • Open Inconveniences: ${openCount} • Contact: ${matchedCustomer.email} / ${matchedCustomer.phone}.`;
  }

  // Direct ticket lookup
  const ticketMatch = query.toUpperCase().match(/TKT-\d+/);
  if (ticketMatch) {
    const tkt = state.tickets.find((t) => t.id === ticketMatch[0]);
    if (tkt) {
      return `${tkt.id} [${tkt.status.toUpperCase()} • ${tkt.priority}]: ${tkt.subject} for ${tkt.customerName}. ${tkt.agentResolution ? `Resolution: ${tkt.agentResolution}` : `Inconvenience: ${tkt.inconvenienceDetails}`}`;
    }
  }

  // Direct order lookup
  const orderMatch = query.toUpperCase().match(/ORD-LIFE20-[A-Z0-9-]+/);
  if (orderMatch) {
    const found = orders.find((o) => o.orderId === orderMatch[0]);
    if (found) {
      return `Order ${found.orderId}: Status ${found.status.replaceAll('_', ' ')}, Method: ${found.paymentMethod}, OS: ${found.platform}, Email: ${found.email}, Ref: ${found.transactionRef}.`;
    }
  }

  if (q.includes('open') || q.includes('inconvenience') || q.includes('ticket') || q.includes('issue')) {
    const open = state.tickets.filter((t) => t.status !== 'resolved');
    return `There are currently ${open.length} open customer inconveniences across ${state.customers.length} CRM accounts. Highest priority: ${open[0] ? `${open[0].id} (${open[0].customerName} — ${open[0].subject})` : 'None, all resolved!'}`;
  }

  if (q.includes('analytics') || q.includes('csat') || q.includes('health') || q.includes('revenue')) {
    const analytics = computeCrmAnalytics(state);
    return `CRM Analytics Summary: Avg Health ${analytics.avgHealthScore}%, Avg CSAT ${analytics.avgCsat}%, SLA Met ${analytics.slaCompliance}%, Resolution Rate ${analytics.resolutionRate}%, Total CRM LTV $${analytics.totalLtvUsd}.`;
  }

  if (q.includes('whatsapp') || q.includes('pay') || q.includes('20') || q.includes('lifetime')) {
    return 'Customers can buy the $20 Premier Lifetime pack via WhatsApp Pay, Free UPI QR, or Free Hosted Checkout with instant Order ID tracking (ORD-LIFE20-...) and unlock all CRM, Fleet, GitHub Releases & multi-OS downloads.';
  }

  return `One-Control CRM Agent ready: ${state.customers.length} customers tracked, ${state.tickets.filter((t) => t.status !== 'resolved').length} open inconveniences, Avg CSAT ${computeCrmAnalytics(state).avgCsat}%. Type a customer name, store code (e.g. STR-TOR-001), ticket ID (TKT-401), or order ID (ORD-LIFE20-...) for full details.`;
}

export function computeCrmAnalytics(state: CrmState) {
  const totalCustomers = state.customers.length;
  const totalTickets = state.tickets.length;
  const resolvedTickets = state.tickets.filter((t) => t.status === 'resolved').length;
  const openTickets = totalTickets - resolvedTickets;

  const avgHealthScore = Math.round(
    state.customers.reduce((sum, c) => sum + c.healthScore, 0) / Math.max(1, totalCustomers),
  );
  const avgCsat = Math.round(
    state.customers.reduce((sum, c) => sum + c.csatScore, 0) / Math.max(1, totalCustomers),
  );
  const avgResponseMins =
    Math.round(
      (state.tickets.reduce((sum, t) => sum + t.responseMinutes, 0) / Math.max(1, totalTickets)) * 10,
    ) / 10;

  const orders = loadOrders();
  const totalLtvUsd =
    state.customers.reduce((sum, c) => sum + c.lifetimeValueUsd, 0) +
    orders.filter((o) => o.status === 'verified_unlocked').length * 20;

  const resolutionRate = Math.round((resolvedTickets / Math.max(1, totalTickets)) * 100);
  const slaCompliance = Math.min(100, Math.round(92 + resolutionRate * 0.08));

  const categoryCounts = state.tickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.category] = (acc[t.category] ?? 0) + 1;
    return acc;
  }, {});

  const tierBreakdown = {
    'Premier Lifetime': state.customers.filter((c) => c.tier === 'Premier Lifetime').length,
    Enterprise: state.customers.filter((c) => c.tier === 'Enterprise').length,
    'Free Live': state.customers.filter((c) => c.tier === 'Free Live').length,
  };

  return {
    totalCustomers,
    totalTickets,
    openTickets,
    resolvedTickets,
    avgHealthScore,
    avgCsat,
    avgResponseMins,
    totalLtvUsd,
    resolutionRate,
    slaCompliance,
    categoryCounts,
    tierBreakdown,
    ordersCount: orders.length,
  };
}
