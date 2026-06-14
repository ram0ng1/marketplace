#!/usr/bin/env node
/**
 * Captures polished English screenshots of the marketplace for a
 * discuss.flarum.org announcement. Auth via injected session_remember token
 * delivered as a flarum_remember cookie over CDP. Desktop high-res.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

const ROOT = 'd:/laragon/www/flarum/workbench/marketplace/tests/E2E';
const SHOTS = join(ROOT, 'screenshots', 'announcement-en');
const FORUM = 'https://alegatest.alega.com.br';
const HOST = 'alegatest.alega.com.br';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9351;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log('[' + new Date().toISOString().slice(11, 23) + ']', ...a);

const TOKEN = (await readFile(join(ROOT, '_token.txt'), 'utf8')).trim();
if (!TOKEN || TOKEN.length < 20) { console.error('No token'); process.exit(1); }

await mkdir(SHOTS, { recursive: true });
const profile = join(tmpdir(), 'mp-announce-' + randomBytes(6).toString('hex'));
await mkdir(profile, { recursive: true });

const edge = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--no-sandbox',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile,
  '--force-device-scale-factor=2',
  '--hide-scrollbars',
  '--window-size=1440,2200',
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });
edge.stderr.on('data', () => {});

let info = null;
for (let i = 0; i < 40; i++) {
  await sleep(500);
  try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/version'); if (r.ok) { info = await r.json(); break; } } catch (e) {}
}
if (!info) { console.error('CDP failed'); edge.kill(); process.exit(1); }

const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });

let nid = 1;
const pending = new Map();
const handlers = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id != null && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) reject(new Error(m.method + ': ' + m.error.message));
    else resolve(m.result);
  } else if (m.method) {
    for (const h of handlers) h(m);
  }
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = nid++;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify(sessionId ? { id, sessionId, method, params } : { id, method, params }));
});

const { targetInfos } = await send('Target.getTargets');
const pageTarget = targetInfos.find(t => t.type === 'page');
const { sessionId } = await send('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true });
const sess = (m, p) => send(m, p, sessionId);

await sess('Page.enable');
await sess('Runtime.enable');
await sess('Network.enable');

// Set the remember cookie BEFORE any navigation.
await sess('Network.setCookie', {
  name: 'flarum_remember', value: TOKEN, domain: HOST, path: '/',
  httpOnly: true, secure: true,
});
log('cookie set');

async function waitLoad() {
  return new Promise((resolve) => {
    const h = (m) => { if (m.method === 'Page.loadEventFired') { handlers.splice(handlers.indexOf(h), 1); resolve(); } };
    handlers.push(h);
    setTimeout(() => { const i = handlers.indexOf(h); if (i >= 0) handlers.splice(i, 1); resolve(); }, 25000);
  });
}

async function goto(url, settle = 3500) {
  log('navigate', url);
  await sess('Page.navigate', { url });
  await waitLoad();
  await sleep(settle);
}

async function evalIn(expr) {
  const r = await sess('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
}

async function shoot(name) {
  const r = await sess('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  const p = join(SHOTS, name + '.png');
  await writeFile(p, Buffer.from(r.data, 'base64'));
  const sz = (await stat(p)).size;
  log('  shot', name + '.png', sz, 'bytes');
  return sz;
}

// ---- Verify login + English ----
await goto(FORUM + '/');
const who = await evalIn(`(window.app && app.session && app.session.user) ? app.session.user.username() : null`);
log('logged in as:', who);
if (who !== 'ramon') {
  log('WARNING: not logged in as ramon (got ' + who + ')');
}
const navText = await evalIn(`(document.querySelector('.item-marketplaceShop, .Navigation, header')?.innerText || '').slice(0,200)`);
log('nav/header sample:', JSON.stringify((navText||'').replace(/\s+/g,' ').slice(0,120)));

const report = [];

// 1. Shop
await goto(FORUM + '/shop');
let okShop = await evalIn(`document.querySelectorAll('.MarketplaceProductCard, .ProductCard, [class*="ProductCard"], .Marketplace-grid > *').length`);
log('shop product cards:', okShop);
report.push(['shop.png', await shoot('shop')]);

// 2. Seller store dashboard
await goto(FORUM + '/my/store');
report.push(['seller-store.png', await shoot('seller-store')]);

// 3. Seller products
await goto(FORUM + '/my/products');
report.push(['seller-products.png', await shoot('seller-products')]);

// 4. Product creation modal - type chooser
log('opening new-product modal');
const clicked = await evalIn(`
(function(){
  const cands = Array.from(document.querySelectorAll('button, a.Button'));
  const re = /(new product|create product|add product|novo produto)/i;
  let btn = cands.find(b => re.test((b.textContent||'').trim()));
  if (!btn) btn = document.querySelector('.Button--primary');
  if (btn) { btn.click(); return (btn.textContent||'').trim(); }
  return null;
})()
`);
log('clicked button:', clicked);
await sleep(1800);
const modalHas = await evalIn(`!!document.querySelector('.Modal, .Modal-content, [class*="Modal"]')`);
log('modal present:', modalHas);
report.push(['seller-product-modal.png', await shoot('seller-product-modal')]);
// close modal if any
await evalIn(`document.querySelector('.Modal-close, .Button--icon.Modal-close')?.click(); true`).catch(()=>{});
await sleep(500);

// 5. Seller profile
await goto(FORUM + '/u/ramon/seller');
report.push(['seller-profile.png', await shoot('seller-profile')]);

// 6. Seller profile reviews section - scroll to reviews
await evalIn(`
(function(){
  const el = Array.from(document.querySelectorAll('*')).find(e => /reviews|avaliaç/i.test((e.className||'')+'' ) && e.querySelector && e.querySelector('[class*="review"], [class*="Review"]'));
  const target = document.querySelector('[class*="SellerReviews"], [class*="reviews"], [class*="Reviews"]');
  if (target) target.scrollIntoView({block:'start'});
  else window.scrollTo(0, document.body.scrollHeight);
  return true;
})()
`).catch(()=>{});
await sleep(1500);
report.push(['seller-profile-reviews.png', await shoot('seller-profile-reviews')]);

// 7. Reviews tab on a user profile (allegatest has both product + seller reviews)
await goto(FORUM + '/u/allegatest/reviews');
report.push(['reviews-tab.png', await shoot('reviews-tab')]);

// 8. Plans
await goto(FORUM + '/plans');
report.push(['plans.png', await shoot('plans')]);

// 9. Courses
await goto(FORUM + '/courses');
report.push(['courses.png', await shoot('courses')]);

// 10. Product detail (id 10 = "[E2E] Produto com taxa", digital, 2 reviews)
await goto(FORUM + '/product/10');
let pdHas = await evalIn(`(document.body.innerText||'').slice(0,80)`);
log('product detail body sample:', JSON.stringify((pdHas||'').replace(/\s+/g,' ')));
report.push(['product-detail.png', await shoot('product-detail')]);

// Done
log('=== capture summary ===');
for (const [n, sz] of report) log(n, sz);
ws.close();
edge.kill();
await sleep(800);
try { await rm(profile, { recursive: true, force: true }); } catch (e) {}
console.log('DONE');
