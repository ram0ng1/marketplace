import { api } from './api';

type Totals = { subtotal: number; shipping: number; total: number; count: number };
type Listener = (s: CartState) => void;

export type CartItem = {
  id: number;
  product_id: number;
  quantity: number;
  product: {
    id: number;
    name: string;
    price: number;
    image: string | null;
    type: 'physical' | 'digital' | 'service';
    package_name?: string | null;
    slug?: string | null;
    stock: number;
    shipping_cost: number;
    is_open_source?: boolean;
    billing_cycle?: 'one_time' | 'monthly' | 'yearly';
  } | null;
};

export type CartState = {
  items: CartItem[];
  totals: Totals;
  loading: boolean;
};

// Cache persistido em localStorage para que o contador e o estado "não lido"
// apareçam instantaneamente ao recarregar a página, sem esperar o fetch.
const UNREAD_KEY = 'marketplace_cart_unread';
const TOTALS_KEY = 'marketplace_cart_totals';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

function readUnread(): number {
  try {
    const v = localStorage.getItem(UNREAD_KEY);
    const n = v ? parseInt(v, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch { return 0; }
}

function writeUnread(n: number) {
  try {
    if (n > 0) localStorage.setItem(UNREAD_KEY, String(n));
    else localStorage.removeItem(UNREAD_KEY);
  } catch { /* storage disabled */ }
}

function readTotals(): Totals {
  try {
    const v = safeParse<Partial<Totals>>(localStorage.getItem(TOTALS_KEY), {});
    return {
      subtotal: Number(v.subtotal) || 0,
      shipping: Number(v.shipping) || 0,
      total: Number(v.total) || 0,
      count: Number(v.count) || 0,
    };
  } catch { return { subtotal: 0, shipping: 0, total: 0, count: 0 }; }
}

function writeTotals(t: Totals) {
  try {
    if ((t.count || 0) > 0) localStorage.setItem(TOTALS_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOTALS_KEY);
  } catch { /* storage disabled */ }
}

const state: CartState = {
  items: [],
  totals: readTotals(),
  loading: false,
};

let unread = readUnread();

const listeners: Listener[] = [];

function emit() {
  listeners.forEach((l) => l(state));
  if (typeof m !== 'undefined' && (m as any).redraw) {
    try { (m as any).redraw(); } catch { /* not in redraw cycle */ }
  }
}

export const cartStore = {
  get: () => state,
  getUnread: () => unread,
  markSeen() {
    if (unread === 0) return;
    unread = 0;
    writeUnread(0);
    emit();
  },
  subscribe(l: Listener) {
    listeners.push(l);
    return () => {
      const i = listeners.indexOf(l);
      if (i > -1) listeners.splice(i, 1);
    };
  },
  async load() {
    state.loading = true;
    emit();
    try {
      const r = await api('GET', '/marketplace/cart');
      state.items = r.data ?? [];
      state.totals = r.totals ?? state.totals;
      writeTotals(state.totals);
      if ((state.totals.count || 0) === 0 && unread !== 0) {
        unread = 0;
        writeUnread(0);
      }
    } finally {
      state.loading = false;
      emit();
    }
  },
  async add(productId: number, quantity = 1, cycle?: 'monthly' | 'yearly') {
    // cycle só importa pra produtos com dual-billing — backend ignora
    // pra demais (cai no billing_cycle do produto).
    const body: any = { product_id: productId, quantity };
    if (cycle === 'monthly' || cycle === 'yearly') body.cycle = cycle;
    const r = await api('POST', '/marketplace/cart/items', body);
    state.totals = r.totals ?? state.totals;
    writeTotals(state.totals);
    unread = unread + quantity;
    writeUnread(unread);
    await this.load();
    return r;
  },
  async addBundle(bundleId: number, quantity = 1) {
    const r = await api('POST', '/marketplace/cart/items', { bundle_id: bundleId, quantity });
    state.totals = r.totals ?? state.totals;
    writeTotals(state.totals);
    unread = unread + quantity;
    writeUnread(unread);
    await this.load();
    return r;
  },
  async update(itemId: number, quantity: number) {
    const r = await api('PATCH', `/marketplace/cart/items/${itemId}`, { quantity });
    state.totals = r.totals ?? state.totals;
    writeTotals(state.totals);
    const found = state.items.find((i) => i.id === itemId);
    if (found) found.quantity = quantity;
    emit();
    return r;
  },
  async remove(itemId: number) {
    await api('DELETE', `/marketplace/cart/items/${itemId}`);
    state.items = state.items.filter((i) => i.id !== itemId);
    await this.load();
  },
  async clear() {
    await api('DELETE', '/marketplace/cart');
    state.items = [];
    state.totals = { subtotal: 0, shipping: 0, total: 0, count: 0 };
    writeTotals(state.totals);
    unread = 0;
    writeUnread(0);
    emit();
  },
};
