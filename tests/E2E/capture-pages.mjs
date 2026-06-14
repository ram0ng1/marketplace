#!/usr/bin/env node
/**
 * Captures authenticated SPA screenshots for the full-matrix report.
 * Sets the flarum_remember cookie via CDP, then navigates to each page.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://alegatest.alega.com.br';
const SHOTS = join(__dirname, 'screenshots', 'full-matrix');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const CDP_PORT = 9450;
const remember = JSON.parse(await readFile(join(__dirname, '.e2e-remember.json'), 'utf8'));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);
await mkdir(SHOTS, { recursive: true });

const profile = join(tmpdir(), 'mp-cap-' + randomBytes(6).toString('hex'));
await mkdir(profile, { recursive: true });
const edge = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + CDP_PORT, '--user-data-dir=' + profile,
  '--window-size=1440,2200', 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });
edge.stderr.on('data', () => {});

let info = null;
for (let i = 0; i < 30; i++) { await sleep(500); try { const r = await fetch('http://127.0.0.1:' + CDP_PORT + '/json/version'); if (r.ok) { info = await r.json(); break; } } catch {} }
if (!info) { console.error('CDP failed'); edge.kill(); process.exit(1); }

class CDP {
  constructor(ws) { this.ws = ws; this.nextId = 1; this.pending = new Map(); this.handlers = [];
    ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data);
      if (m.id != null && this.pending.has(m.id)) { const { resolve, reject } = this.pending.get(m.id); this.pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); }
      else if (m.method) for (const h of this.handlers) h(m); }); }
  static async connect(url) { const ws = new WebSocket(url); await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', () => rej(new Error('ws')), { once: true }); }); return new CDP(ws); }
}
const browser = await CDP.connect(info.webSocketDebuggerUrl);
const { targetInfos } = await new Promise((res) => { const id = browser.nextId++; browser.pending.set(id, { resolve: res, reject: () => {} }); browser.ws.send(JSON.stringify({ id, method: 'Target.getTargets' })); });
const page = targetInfos.find(t => t.type === 'page');
const attached = await new Promise((res) => { const id = browser.nextId++; browser.pending.set(id, { resolve: res, reject: () => {} }); browser.ws.send(JSON.stringify({ id, method: 'Target.attachToTarget', params: { targetId: page.targetId, flatten: true } })); });
const sessionId = attached.sessionId;
function send(method, params = {}) { const id = browser.nextId++; return new Promise((resolve, reject) => { browser.pending.set(id, { resolve, reject }); browser.ws.send(JSON.stringify({ id, sessionId, method, params })); }); }

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');

// Set remember cookie
async function setUser(token) {
  await send('Network.setCookie', { name: 'flarum_remember', value: token, domain: 'alegatest.alega.com.br', path: '/', httpOnly: true, secure: true });
}

const consoleErrors = {};
let currentLabel = '';
browser.handlers.push((m) => { if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { (consoleErrors[currentLabel] ||= []).push((m.params.args || []).map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200)); } });

async function nav(label, path, waitMs = 5500) {
  currentLabel = label;
  await send('Page.navigate', { url: ORIGIN + path });
  await sleep(waitMs);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(SHOTS, label + '.png'), Buffer.from(r.data, 'base64'));
  log('shot', label, '(', (consoleErrors[label] || []).length, 'console errors )');
}

// Buyer pages (real SPA routes)
await setUser(remember['buyer-a']);
await nav('page-shop', '/shop');
await nav('page-product-digital', '/item/e2e-produto-digital');
await nav('page-product-book', '/product/22');
await nav('page-my-downloads', '/my/downloads');
await nav('page-my-orders', '/my/orders');
await nav('page-notifications', '/?e2e=notif');
// open notifications dropdown via JS
currentLabel = 'page-notifications';
await send('Runtime.evaluate', { expression: `(function(){var b=document.querySelector('.Notifications-button button, .item-notifications button, button.Notifications-button'); if(b) b.click();})()` });
await sleep(2500);
{ const r = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(join(SHOTS, 'page-notifications.png'), Buffer.from(r.data, 'base64')); log('shot page-notifications (notif dropdown)'); }

// Admin pages
await setUser(remember['admin']);
await nav('page-admin-products', '/admin#/extension/ramon-marketplace', 6500);
// Try the marketplace admin products tab directly if SPA route exists
await nav('page-admin-marketplace', '/admin', 6000);

await writeFile(join(SHOTS, 'console-errors.json'), JSON.stringify(consoleErrors, null, 2));
log('\nconsole errors summary:', JSON.stringify(consoleErrors, null, 2).slice(0, 800));

browser.ws.close(); edge.kill(); await sleep(500);
try { await (await import('node:fs/promises')).rm(profile, { recursive: true, force: true }); } catch {}
log('done');
