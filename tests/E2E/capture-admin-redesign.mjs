#!/usr/bin/env node
/**
 * Captura screenshots dos modais do admin do marketplace, autenticado como
 * ramon (id 6363) via cookie flarum_remember (token injetado no banco).
 * Coleta erros de console por screenshot. Arquivo temporário, NÃO commitar.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

const SHOTS = 'd:/laragon/www/flarum/workbench/marketplace/tests/E2E/screenshots/admin-redesign';
const FORUM = 'http://flarum.test';
const TOKEN = process.env.MP_TOKEN || 'mpredesignbe81286a8996fdd97ac4cb80';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9351;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[' + new Date().toISOString().slice(11, 23) + ']', ...a);

await mkdir(SHOTS, { recursive: true });
const profile = join(tmpdir(), 'mp-admin-' + randomBytes(6).toString('hex'));
await mkdir(profile, { recursive: true });

const edge = spawn(
  EDGE,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    '--window-size=1500,1200',
    'about:blank',
  ],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);
edge.stderr.on('data', () => {});

let info = null;
for (let i = 0; i < 30; i++) {
  await sleep(500);
  try {
    const r = await fetch('http://127.0.0.1:' + PORT + '/json/version');
    if (r.ok) { info = await r.json(); break; }
  } catch (e) {}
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
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = nid++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify(sessionId ? { id, sessionId, method, params } : { id, method, params }));
  });

const { targetInfos } = await send('Target.getTargets');
const pageTarget = targetInfos.find((t) => t.type === 'page');
const { sessionId } = await send('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true });
const sess = (m, p) => send(m, p, sessionId);

await sess('Page.enable');
await sess('Runtime.enable');
await sess('Network.enable');

// O config.php aponta para o host remoto; os assets viriam de
// alegatest.alega.com.br (versão antiga). Reescrevemos as requisições de
// asset para o host local, garantindo que a captura use o build atual.
await sess('Fetch.enable', { patterns: [{ urlPattern: 'https://alegatest.alega.com.br/*' }] });
handlers.push((m) => {
  if (m.method !== 'Fetch.requestPaused') return;
  const reqId = m.params.requestId;
  const url = m.params.request.url;
  const local = url.replace('https://alegatest.alega.com.br', 'http://flarum.test');
  if (local !== url && /\/assets\//.test(local)) {
    sess('Fetch.continueRequest', { requestId: reqId, url: local }).catch(() => {});
  } else {
    sess('Fetch.continueRequest', { requestId: reqId }).catch(() => {});
  }
});

const consoleErrors = [];
handlers.push((m) => {
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleErrors.push(m.params.args.map((a) => a.value || a.description || '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('EXC: ' + (m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || ''));
  }
});

await sess('Network.setCookie', {
  name: 'flarum_remember',
  value: TOKEN,
  domain: 'flarum.test',
  path: '/',
  httpOnly: true,
});

async function waitLoad() {
  return new Promise((resolve) => {
    const h = (m) => { if (m.method === 'Page.loadEventFired') { handlers.splice(handlers.indexOf(h), 1); resolve(); } };
    handlers.push(h);
    setTimeout(() => { const i = handlers.indexOf(h); if (i >= 0) handlers.splice(i, 1); resolve(); }, 25000);
  });
}

async function goto(url) {
  log('navigate', url);
  await sess('Page.navigate', { url });
  await waitLoad();
  await sleep(3500);
}

async function clearAlerts() {
  await evalIn(`(function(){ try { if(app.alerts && typeof app.alerts.clear === 'function'){ app.alerts.clear(); m.redraw(); } } catch(e){} return true; })()`).catch(() => {});
}

async function shoot(name) {
  const before = consoleErrors.length;
  const r = await sess('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
  log('shot', name, Buffer.from(r.data, 'base64').length, 'errs+', consoleErrors.length - before);
}

async function evalIn(expr) {
  const r = await sess('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
}

const ADMIN = FORUM + '/admin#/extension/ramon-marketplace';

async function gotoTab(tab) {
  await evalIn(`(function(){ m.route.set(app.route('extension',{id:'ramon-marketplace'})+'?tab=${tab}'); return true; })()`);
  await sleep(2500);
}

async function whoami() {
  return evalIn(`(function(){ try { return app.session && app.session.user ? app.session.user.username() : 'GUEST'; } catch(e){ return 'ERR:'+e.message; } })()`);
}

await goto(ADMIN);
log('whoami:', await whoami());

// O config.php aponta apiUrl para o host remoto; localmente isso vira
// requisição cross-origin que falha. Reescrevemos para o mesmo host para
// que os dados carreguem de fato (sem CORS) durante a captura.
await evalIn(`(function(){ try { app.forum.data.attributes.apiUrl = location.origin + '/api'; if(app.forum.data.attributes.baseUrl) app.forum.data.attributes.baseUrl = location.origin; return app.forum.attribute('apiUrl'); } catch(e){ return 'ERR:'+e.message; } })()`);
await sleep(500);
await gotoTab('dashboard');
await sleep(800);
await shoot('00-admin-dashboard');

// Products list
await gotoTab('products');
await shoot('01-products-list');

// New product modal
await evalIn(`(function(){ const v = document.querySelector('.MarketplaceAdmin-actions .Button--primary'); if(v) v.click(); return !!v; })()`);
await sleep(2500);
await shoot('02-product-modal-new');

// Switch to the Faturamento (billing) tab, which always exists.
await evalIn(`(function(){ const tabs=document.querySelectorAll('.MarketplaceProductModal-tabs button'); const last=tabs[tabs.length-1]; if(last) last.click(); return tabs.length; })()`);
await sleep(1400);
await shoot('03-product-modal-tab');
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);
await sleep(1200);

// Plans list
await gotoTab('plans');
await shoot('04-plans-list');
await evalIn(`(function(){ const v = document.querySelector('.MarketplaceAdmin-actions .Button--primary'); if(v) v.click(); return !!v; })()`);
await sleep(2500);
await shoot('05-plan-modal-new');
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);
await sleep(1000);

// Books list + modal (click first edit button)
await gotoTab('books');
await shoot('06-books-list');
await evalIn(`(function(){ const b=document.querySelector('.MarketplaceAdmin-table .Button--icon'); if(b) b.click(); return !!b; })()`);
await sleep(2500);
await shoot('07-book-modal-edit');
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);
await sleep(1000);

// Courses list + modal
await gotoTab('courses');
await shoot('08-courses-list');
await evalIn(`(function(){ const b=document.querySelector('.MarketplaceAdmin-table .Button--icon'); if(b) b.click(); return !!b; })()`);
await sleep(3000);
await shoot('09-course-modal-edit');
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);
await sleep(1000);

// Bundles list + modal
await gotoTab('bundles');
await shoot('10-bundles-list');
await evalIn(`(function(){ const pen=document.querySelector('.MarketplaceAdmin-rowActions .fa-pen'); if(pen){ (pen.closest('button')||pen).click(); return 'edit'; } const nb=document.querySelector('.MarketplaceAdmin-pageHead .Button--primary, .MarketplaceAdmin-bundles .Button--primary'); if(nb){ nb.click(); return 'new'; } return 'none'; })()`);
await sleep(2800);
await shoot('11-bundle-modal');
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);
await sleep(1000);

// Product invites modal: go to products, click a private product's invite icon
await gotoTab('products');
await sleep(2500);
const invClicked = await evalIn(`(function(){ const icons=document.querySelectorAll('.MarketplaceAdmin-table .fa-user-plus'); if(icons.length){ const btn=icons[0].closest('button')||icons[0]; btn.scrollIntoView({block:'center'}); btn.click(); return 'clicked '+icons.length; } return 'none'; })()`);
log('invites click:', invClicked);
await sleep(3000);
await shoot('12-product-invites-modal');
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);
await sleep(800);

// Dark mode: persiste o tema no localStorage e recarrega para o painel
// bootar escuro, depois reabre o modal de produto.
await evalIn(`(function(){ try { localStorage.setItem('marketplace_admin_theme','dark'); } catch(e){} return true; })()`);
await goto(ADMIN);
await evalIn(`(function(){ try { app.forum.data.attributes.apiUrl = location.origin + '/api'; } catch(e){} return true; })()`);
await gotoTab('products');
await sleep(1500);
const darkOn = await evalIn(`(function(){ const has=document.body.classList.contains('MarketplaceAdmin--dark'); const bg = getComputedStyle(document.querySelector('.MarketplaceAdminPage')||document.body).backgroundColor; return has+' bg='+bg; })()`);
log('dark state:', darkOn);
await sleep(800);
await shoot('13a-products-list-dark');
await evalIn(`(function(){ const v = document.querySelector('.MarketplaceAdmin-actions .Button--primary'); if(v) v.click(); return !!v; })()`);
await sleep(3000);
await shoot('13-product-modal-dark');
await evalIn(`(function(){ try { localStorage.setItem('marketplace_admin_theme','light'); } catch(e){} return true; })()`);
await evalIn(`(function(){ const c=document.querySelector('.Modal-close .Button'); if(c) c.click(); return true; })()`);

log('TOTAL console errors:', consoleErrors.length);
if (consoleErrors.length) {
  for (const e of consoleErrors.slice(0, 40)) log('  ERR:', e.slice(0, 200));
}
await writeFile(join(SHOTS, '_console-errors.txt'), consoleErrors.join('\n') || '(none)');

ws.close();
edge.kill();
await sleep(500);
try { await rm(profile, { recursive: true, force: true }); } catch (e) {}
console.log('DONE');
