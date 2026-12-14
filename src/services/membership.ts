const MEMBERSHIP_KEY = 'sk_astc_lifetime_member_v1';
const ORDERS_KEY = 'sk_astc_lifetime_orders_v1';

export type PaymentMethod = 'whatsapp_pay' | 'upi_qr' | 'free_gateway';
export type PaymentOrderStatus = 'initiated' | 'awaiting_whatsapp_receipt' | 'verified_unlocked';

export interface LifetimeOrderRecord {
  orderId: string;
  email: string;
  platform: string;
  paymentMethod: PaymentMethod;
  amountUsd: number;
  status: PaymentOrderStatus;
  transactionRef: string;
  createdAt: string;
  updatedAt: string;
}

export interface LifetimeMembershipState {
  isLifetimeMember: boolean;
  licenseKey: string | null;
  email: string | null;
  activatedAt: string | null;
  orderId: string | null;
  paymentMethod: PaymentMethod | null;
}

const DEFAULT_STATE: LifetimeMembershipState = {
  isLifetimeMember: false,
  licenseKey: null,
  email: null,
  activatedAt: null,
  orderId: null,
  paymentMethod: null,
};

export function generateOrderId(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD-LIFE20-${stamp}-${rand}`;
}

export function loadOrders(): LifetimeOrderRecord[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LifetimeOrderRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveOrders(orders: LifetimeOrderRecord[]): void {
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
}

export function createTrackedOrder(
  email: string,
  platform: string,
  paymentMethod: PaymentMethod,
  transactionRef = '',
): LifetimeOrderRecord {
  const now = new Date().toISOString();
  const order: LifetimeOrderRecord = {
    orderId: generateOrderId(),
    email: email.trim() || 'member@sk-astc.io',
    platform,
    paymentMethod,
    amountUsd: 20,
    status: paymentMethod === 'whatsapp_pay' ? 'awaiting_whatsapp_receipt' : 'initiated',
    transactionRef: transactionRef.trim() || 'Pending confirmation',
    createdAt: now,
    updatedAt: now,
  };
  const existing = loadOrders();
  saveOrders([order, ...existing]);
  return order;
}

export function markOrderVerified(
  orderId: string,
  transactionRef?: string,
): LifetimeOrderRecord | null {
  const orders = loadOrders();
  const found = orders.find((o) => o.orderId === orderId);
  if (!found) return null;
  found.status = 'verified_unlocked';
  if (transactionRef?.trim()) {
    found.transactionRef = transactionRef.trim();
  }
  found.updatedAt = new Date().toISOString();
  saveOrders(orders);
  return found;
}

export function loadMembership(): LifetimeMembershipState {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('checkout') === 'success' || params.get('lifetime') === 'unlocked') {
        const unlocked: LifetimeMembershipState = {
          isLifetimeMember: true,
          licenseKey: 'SKASTC-LIFE20-VERIFIED',
          email: params.get('email') || 'member@sk-astc.io',
          activatedAt: new Date().toISOString(),
          orderId: params.get('orderId') || 'ORD-LIFE20-DIRECT',
          paymentMethod: 'free_gateway',
        };
        localStorage.setItem(MEMBERSHIP_KEY, JSON.stringify(unlocked));
        return unlocked;
      }
    }
    const raw = localStorage.getItem(MEMBERSHIP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LifetimeMembershipState;
      if (typeof parsed.isLifetimeMember === 'boolean') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_STATE;
}

export function activateLifetimeMembership(
  email: string,
  options?: { key?: string; orderId?: string; paymentMethod?: PaymentMethod; transactionRef?: string },
): LifetimeMembershipState {
  const cleanEmail = email.trim() || 'member@sk-astc.io';
  const hash = Array.from(cleanEmail.toUpperCase()).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 999999,
    104729,
  );
  if (options?.orderId) {
    markOrderVerified(options.orderId, options.transactionRef);
  }
  const next: LifetimeMembershipState = {
    isLifetimeMember: true,
    licenseKey: options?.key || `SKASTC-LIFE20-${String(hash).padStart(6, '0')}`,
    email: cleanEmail,
    activatedAt: new Date().toISOString(),
    orderId: options?.orderId ?? null,
    paymentMethod: options?.paymentMethod ?? 'whatsapp_pay',
  };
  try {
    localStorage.setItem(MEMBERSHIP_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearLifetimeMembership(): LifetimeMembershipState {
  try {
    localStorage.removeItem(MEMBERSHIP_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_STATE;
}

export function buildWhatsAppUrl(message: string): string {
  const configured = (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message);
  return configured ? `https://wa.me/${configured}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
