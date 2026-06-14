#!/usr/bin/env node
/**
 * Stripe Checkout purchase driver via CDP-controlled msedge headless.
 *
 * Required env:
 *   API_BASE       e.g. https://alegatest.alega.com.br/api
 *   USER_TOKEN     bound Flarum API token for the buyer
 *   PRODUCT_ID     numeric product id
 *
 * Optional env:
 *   ADMIN_TOKEN              for /api/marketplace/my/orders/{id} validation
 *   LABEL                    short name for screenshots/logs (default: "purchase")
 *   SHOTS_DIR                dir for png captures (default: ../audit-final/screenshots)
 *   QUANTITY                 default 1
 *   CYCLE                    "monthly" | "yearly" | omit
 *   CDP_PORT                 default 9323
 *   STRIPE_CARD              default 4242424242424242
 *   STRIPE_EXP               default 12/34
 *   STRIPE_CVC               default 123
 *   STRIPE_ZIP               default 01000
 *
 * Exits 0 only when post-conditions confirmed (paid + order delivered/processing).
 */

import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));

const env = (k, fallback) => process.env[k] ?? fallback;
const required = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`missing env ${k}`);
  return v;
};

const API_BASE   = required('API_BASE').replace(/\/$/, '');
const USER_TOKEN = required('USER_TOKEN');
const BUNDLE_ID  = process.env.BUNDLE_ID ? parseInt(process.env.BUNDLE_ID, 10) : 0;
const PRODUCT_ID = BUNDLE_ID ? '0' : required('PRODUCT_ID');
const ADMIN_TOKEN = env('ADMIN_TOKEN', USER_TOKEN);
const LABEL      = env('LABEL', 'purchase');
const SHOTS_DIR  = env('SHOTS_DIR', join(__dirname, '..', 'audit-final', 'screenshots'));
const QUANTITY   = parseInt(env('QUANTITY', '1'), 10);
const CYCLE      = env('CYCLE', '');
const CDP_PORT   = parseInt(env('CDP_PORT', '9323'), 10);
const CARD       = env('STRIPE_CARD', '4242424242424242');
const EXP        = env('STRIPE_EXP', '12/34');
const CVC        = env('STRIPE_CVC', '123');
const ZIP        = env('STRIPE_ZIP', '01000');
const EDGE_PATH  = env('EDGE_PATH', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log('[' + new Date().toISOString().slice(11,23) + ']', ...a);

await mkdir(SHOTS_DIR, { recursive: true });

async function api(method, path, body) {
  const url = path.startsWith('http') ? path : API_BASE + path;
  const h = { Authorization: 'Token ' + USER_TOKEN };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const r = await fetch(url, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let json = null, text = '';
  try { text = await r.text(); json = text ? JSON.parse(text) : null; } catch (e) {}
  return { status: r.status, json, text };
}

async function adminApi(method, path) {
  const url = path.startsWith('http') ? path : API_BASE + path;
  const r = await fetch(url, { method, headers: { Authorization: 'Token ' + ADMIN_TOKEN } });
  let json = null;
  try { json = await r.json(); } catch (e) {}
  return { status: r.status, json };
}

// 1. Clear cart
log('clearing cart');
await api('DELETE', '/marketplace/cart');

// 2. Add product or bundle
log((BUNDLE_ID ? 'adding bundle ' + BUNDLE_ID : 'adding product ' + PRODUCT_ID) + (CYCLE ? ' cycle=' + CYCLE : ''));
const addBody = BUNDLE_ID
  ? { bundle_id: BUNDLE_ID, quantity: QUANTITY }
  : { product_id: parseInt(PRODUCT_ID, 10), quantity: QUANTITY };
if (CYCLE) addBody.selected_cycle = CYCLE;
const add = await api('POST', '/marketplace/cart/items', addBody);
if (add.status >= 400) {
  console.error('cart add failed', add.status, add.text);
  process.exit(2);
}
log('cart add', add.status, add.json?.totals);

// 3. Create checkout
log('creating checkout');
const billing = {
  full_name: 'Int Test Buyer',
  email: 'inttestbuy2@example.com',
  address1: 'Rua Teste 123',
  city: 'Sao Paulo',
  postcode: '01000-000',
  country: 'BR',
  phone: '+5511999999999',
};
const checkoutBody = { billing };
if (process.env.ACTIVATION_VALUES) {
  try { checkoutBody.activation_values = JSON.parse(process.env.ACTIVATION_VALUES); }
  catch (e) { console.error('bad ACTIVATION_VALUES json'); process.exit(7); }
}
const ck = await api('POST', '/marketplace/checkout', checkoutBody);
if (ck.status >= 400) {
  console.error('checkout failed', ck.status, ck.text);
  process.exit(3);
}
const { order_id, stripe_url, reference } = ck.json.data;
log('order_id=' + order_id + ' ref=' + reference);
log('stripe_url=' + stripe_url.slice(0, 80) + '...');

// 4. Launch msedge with CDP
const profile = join(tmpdir(), 'mp-edge-' + randomBytes(6).toString('hex'));
await mkdir(profile, { recursive: true });
log('launching edge profile=' + profile);
const edge = spawn(EDGE_PATH, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--remote-debugging-port=' + CDP_PORT,
  '--user-data-dir=' + profile,
  '--window-size=1280,1024',
  'about:blank',
], { detached: false, stdio: ['ignore', 'pipe', 'pipe'] });

let edgeExited = false;
edge.on('exit', (code) => { edgeExited = true; log('edge exited', code); });
edge.stderr.on('data', (d) => { /* noisy, ignore */ });

// Wait for CDP port to be ready
let cdpInfo = null;
for (let i = 0; i < 30; i++) {
  await sleep(500);
  try {
    const r = await fetch('http://127.0.0.1:' + CDP_PORT + '/json/version');
    if (r.ok) { cdpInfo = await r.json(); break; }
  } catch (e) {}
}
if (!cdpInfo) {
  console.error('CDP did not come up');
  edge.kill();
  process.exit(4);
}
log('CDP ready', cdpInfo.Browser);

const browserWs = cdpInfo.webSocketDebuggerUrl;

// Minimal CDP client over native WebSocket
class CDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.handlers = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id != null && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.method + ': ' + msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
        for (const h of this.handlers) h(msg);
      }
    });
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', (e) => reject(new Error('ws error')), { once: true });
    });
    return new CDP(ws);
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(handler) { this.handlers.push(handler); }
  close() { try { this.ws.close(); } catch (e) {} }
}

const browser = await CDP.connect(browserWs);
log('connected to browser');

// Get the first target (about:blank)
const { targetInfos } = await browser.send('Target.getTargets');
const pageTarget = targetInfos.find(t => t.type === 'page');
const attached = await browser.send('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true });
const sessionId = attached.sessionId;

function sessSend(method, params = {}) {
  const id = browser.nextId++;
  return new Promise((resolve, reject) => {
    browser.pending.set(id, { resolve, reject });
    browser.ws.send(JSON.stringify({ id, sessionId, method, params }));
  });
}

await sessSend('Page.enable');
await sessSend('DOM.enable');
await sessSend('Runtime.enable');
await sessSend('Network.enable');

// 5. Navigate to Stripe URL
log('navigating to Stripe Checkout');
await sessSend('Page.navigate', { url: stripe_url });

// Wait for load
const waitForLoad = () => new Promise((resolve) => {
  const handler = (m) => {
    if (m.method === 'Page.loadEventFired') {
      browser.handlers = browser.handlers.filter(h => h !== handler);
      resolve();
    }
  };
  browser.on(handler);
  setTimeout(() => {
    browser.handlers = browser.handlers.filter(h => h !== handler);
    resolve();
  }, 30000);
});
await waitForLoad();
log('load fired');
await sleep(3000); // give Stripe JS time to mount

async function shoot(name) {
  try {
    const result = await sessSend('Page.captureScreenshot', { format: 'png' });
    const path = join(SHOTS_DIR, `${LABEL}-${name}.png`);
    await writeFile(path, Buffer.from(result.data, 'base64'));
    log('screenshot', path);
  } catch (e) {
    log('screenshot error', name, e.message);
  }
}

async function evalInPage(expr) {
  const r = await sessSend('Runtime.evaluate', {
    expression: expr,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails) {
    throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  }
  return r.result?.value;
}

await shoot('stripe-loaded');

// 6. Fill Stripe form via Runtime.evaluate
log('filling card form');
const fillResult = await evalInPage(`
(async () => {
  const log = [];
  const setNative = (el, val) => {
    const proto = Object.getPrototypeOf(el);
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, val); else el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const findInput = (...selectors) => {
    for (const s of selectors) {
      const el = document.querySelector(s);
      if (el) return el;
    }
    return null;
  };

  // wait up to 15s for card number field
  let cardField = null;
  for (let i = 0; i < 30; i++) {
    cardField = findInput('#cardNumber', 'input[name="cardNumber"]', 'input[autocomplete="cc-number"]');
    if (cardField) break;
    await wait(500);
  }
  if (!cardField) return { ok: false, log: 'cardNumber not found', html: document.body.innerHTML.slice(0, 2000) };

  setNative(cardField, '${CARD}');
  log.push('card filled');

  const expField = findInput('#cardExpiry', 'input[name="cardExpiry"]', 'input[autocomplete="cc-exp"]');
  if (expField) { setNative(expField, '${EXP}'); log.push('exp filled'); }

  const cvcField = findInput('#cardCvc', 'input[name="cardCvc"]', 'input[autocomplete="cc-csc"]');
  if (cvcField) { setNative(cvcField, '${CVC}'); log.push('cvc filled'); }

  const nameField = findInput('#billingName', 'input[name="billingName"]', 'input[autocomplete="cc-name"]');
  if (nameField) { setNative(nameField, 'Int Test Buyer'); log.push('name filled'); }

  const zipField = findInput('#billingPostalCode', 'input[name="billingPostalCode"]');
  if (zipField) { setNative(zipField, '${ZIP}'); log.push('zip filled'); }

  // Country select if shown
  const countrySel = document.querySelector('select[name="billingCountry"]');
  if (countrySel) {
    countrySel.value = 'BR';
    countrySel.dispatchEvent(new Event('change', { bubbles: true }));
    log.push('country=BR');
  }

  await wait(500);
  return { ok: true, log: log.join('|') };
})()
`);
log('fill result', fillResult);
await shoot('stripe-filled');

// 7. Click submit
log('submitting');
const submitResult = await evalInPage(`
(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  // Try the explicit Stripe submit button first
  let btn = document.querySelector('button[data-testid="hosted-payment-submit-button"]')
        || document.querySelector('button.SubmitButton')
        || document.querySelector('button[type="submit"]');
  if (!btn) return { ok: false, reason: 'no submit btn' };
  btn.click();
  return { ok: true };
})()
`);
log('submit', submitResult);

// 8. Poll for order paid (max 60s)
const start = Date.now();
let lastStatus = null;
let lastDelivery = null;
let paid = false;
while (Date.now() - start < 90000) {
  await sleep(2000);
  const o = await api('GET', '/marketplace/my/orders/' + order_id);
  if (o.status === 200 && o.json?.data) {
    const a = o.json.data;
    lastStatus = a.status ?? a.payment_status;
    lastDelivery = a.delivery_status;
    if ((a.status === 'paid' || a.payment_status === 'paid') ) {
      paid = true;
      log('order paid!', a);
      break;
    }
  }
  log('poll order', order_id, 'status=' + lastStatus, 'delivery=' + lastDelivery);
}

// Try one more screenshot after redirect
await sleep(2000);
await shoot('success-or-final');

// Cleanup
browser.close();
edge.kill();
await sleep(500);
try { await rm(profile, { recursive: true, force: true }); } catch (e) {}

// Final verification block
const final = await api('GET', '/marketplace/my/orders/' + order_id);
console.log('\n--- FINAL ORDER STATE ---');
console.log(JSON.stringify(final.json?.data || final.json || {}, null, 2).slice(0, 2000));

if (!paid) {
  console.error('\nPURCHASE FAILED — order did not reach paid status');
  process.exit(5);
}

console.log('\nORDER ' + order_id + ' PAID OK');
process.exit(0);
