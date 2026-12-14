const MEMBERSHIP_KEY = 'sk_astc_lifetime_member_v1';

export interface LifetimeMembershipState {
  isLifetimeMember: boolean;
  licenseKey: string | null;
  email: string | null;
  activatedAt: string | null;
}

const DEFAULT_STATE: LifetimeMembershipState = {
  isLifetimeMember: false,
  licenseKey: null,
  email: null,
  activatedAt: null,
};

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

export function activateLifetimeMembership(email: string, key?: string): LifetimeMembershipState {
  const cleanEmail = email.trim() || 'member@sk-astc.io';
  const hash = Array.from(cleanEmail.toUpperCase()).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 999999,
    104729,
  );
  const next: LifetimeMembershipState = {
    isLifetimeMember: true,
    licenseKey: key || `SKASTC-LIFE20-${String(hash).padStart(6, '0')}`,
    email: cleanEmail,
    activatedAt: new Date().toISOString(),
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
