import { api } from './api';

type Totals = { subtotal: number; shipping: number; total: number; count: number; stripe_fee?: number; discount?: number };
type Listener = (s: CartState) => void;

export type CartItem = {
  id: number;
  product_id: number;
  quantity: number;
  selected_cycle?: 'monthly' | 'yearly' | null;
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
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readUnread(): number {
  try {
    const v = localStorage.getItem(UNREAD_KEY);
    const n = v ? parseInt(v, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeUnread(n: number) {
  try {
    if (n > 0) localStorage.setItem(UNREAD_KEY, String(n));
    else localStorage.removeItem(UNREAD_KEY);
  } catch {
    /* storage disabled */
  }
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
  } catch {
    return { subtotal: 0, shipping: 0, total: 0, count: 0 };
  }
}

function writeTotals(t: Totals) {
  try {
    if ((t.count || 0) > 0) localStorage.setItem(TOTALS_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOTALS_KEY);
  } catch {
    /* storage disabled */
  }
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
    try {
      (m as any).redraw();
    } catch {
      /* not in redraw cycle */
    }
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
  async add(productId: number, quantity = 1, cycle?: 'monthly' | 'yearly', licenseType?: 'extended') {
    // cycle só importa pra produtos com dual-billing — backend ignora
    // pra demais (cai no billing_cycle do produto).
    const body: any = { product_id: productId, quantity };
    if (cycle === 'monthly' || cycle === 'yearly') body.cycle = cycle;
    if (licenseType === 'extended') body.license_type = 'extended';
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
    // Mutação otimista — UI responde imediato. Em caso de falha, reverte
    // pro valor anterior e re-emite pra view voltar ao estado correto.
    const found = state.items.find((i) => i.id === itemId);
    const previousQty = found?.quantity;
    try {
      const r = await api('PATCH', `/marketplace/cart/items/${itemId}`, { quantity });
      state.totals = r.totals ?? state.totals;
      writeTotals(state.totals);
      if (found) found.quantity = quantity;
      emit();
      return r;
    } catch (e) {
      if (found && previousQty !== undefined) found.quantity = previousQty;
      emit();
      throw e;
    }
  },
  async remove(itemId: number) {
    // Snapshot do item pra restaurar em caso de falha (rare mas possível
    // — backend pode retornar 409 se item já foi removido em outra tab).
    const previous = state.items.find((i) => i.id === itemId);
    try {
      await api('DELETE', `/marketplace/cart/items/${itemId}`);
      state.items = state.items.filter((i) => i.id !== itemId);
      await this.load();
    } catch (e) {
      // Não removeu nada do state ainda, só relança pra caller tratar
      throw e;
    }
  },
  async clear() {
    const previousItems = state.items.slice();
    const previousTotals = { ...state.totals };
    try {
      await api('DELETE', '/marketplace/cart');
      state.items = [];
      state.totals = { subtotal: 0, shipping: 0, total: 0, count: 0 };
      writeTotals(state.totals);
      unread = 0;
      writeUnread(0);
      emit();
    } catch (e) {
      // Nada foi mutado ainda (writes vêm DEPOIS do api()), mas se algum
      // efeito colateral disparou, restaura ao estado anterior pra UI
      // não ficar inconsistente.
      state.items = previousItems;
      state.totals = previousTotals;
      emit();
      throw e;
    }
  },
};
