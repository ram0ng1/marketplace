#!/usr/bin/env node
/**
 * E2E screenshot + console-error capture for the marketplace extension.
 * Spawns Edge headless, attaches via CDP, sets remember-token cookies for
 * authed surfaces, navigates each route, screenshots, and collects
 * Runtime.exceptionThrown + console.error during the load+settle window.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

const SHOTS = 'd:/laragon/www/flarum/workbench/marketplace/tests/E2E/screenshots/final-2026-06-14';
const FORUM = 'https://alegatest.alega.com.br';
const HOST = 'alegatest.alega.com.br';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = parseInt(process.env.CDP_PORT || '9355', 10);

const SELLER_USERNAME = 'ramon';
const SELLER_SLUG = 'an-test';
const REVIEWER_USERNAME = 'allegatest';
const TOKEN = '043449ee30da54ae70a64cb5ea7e337cd5e63e74'; // ramon (6363), session_remember

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[' + new Date().toISOString().slice(11, 23) + ']', ...a);

await mkdir(SHOTS, { recursive: true });
const profile = join(tmpdir(), 'mp-final-' + randomBytes(6).toString('hex'));
await mkdir(profile, { recursive: true });

const edge = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile,
  '--window-size=1440,2400',
  '--hide-scrollbars',
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });
edge.stderr.on('data', () => {});

let info = null;
for (let i = 0; i < 40; i++) {
  await sleep(500);
  try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/version'); if (r.ok) { info = await r.json(); break; } } catch (e) {}
}
if (!info) { console.error('CDP failed to start'); edge.kill(); process.exit(1); }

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
const pageTarget = targetInfos.find((t) => t.type === 'page');
const { sessionId } = await send('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true });
const sess = (m, p) => send(m, p, sessionId);

await sess('Page.enable');
await sess('Runtime.enable');
await sess('Network.enable');

// Collect console errors + exceptions globally; we snapshot/reset per page.
let errorBucket = [];
handlers.push((m) => {
  if (m.method === 'Runtime.exceptionThrown') {
    const e = m.params.exceptionDetails;
    const txt = e.exception?.description || e.text || JSON.stringify(e);
    errorBucket.push('EXCEPTION: ' + String(txt).split('\n')[0]);
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    const txt = (m.params.args || []).map((a) => a.value ?? a.description ?? a.unserializableValue ?? '').join(' ');
    errorBucket.push('console.error: ' + txt.split('\n')[0]);
  }
});

async function waitLoad() {
  return new Promise((resolve) => {
    const h = (m) => { if (m.method === 'Page.loadEventFired') { handlers.splice(handlers.indexOf(h), 1); resolve(); } };
    handlers.push(h);
    setTimeout(() => { const i = handlers.indexOf(h); if (i >= 0) handlers.splice(i, 1); resolve(); }, 25000);
  });
}

async function evalIn(expr) {
  const r = await sess('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
}

async function setCookie() {
  await sess('Network.setCookie', { name: 'flarum_remember', value: TOKEN, domain: HOST, path: '/', httpOnly: true, secure: true });
}
async function clearCookies() {
  await sess('Network.clearBrowserCookies');
}

const results = [];

async function capture(name, url, settle = 3000) {
  errorBucket = [];
  log('navigate', url);
  await sess('Page.navigate', { url });
  await waitLoad();
  await sleep(settle);
  const r = await sess('Page.captureScreenshot', { format: 'png' });
  const p = join(SHOTS, name + '.png');
  await writeFile(p, Buffer.from(r.data, 'base64'));
  const sz = Buffer.from(r.data, 'base64').length;
  const errs = [...new Set(errorBucket)];
  results.push({ name, url, file: p, size: sz, errors: errs });
  log('shot', name, sz, 'bytes', errs.length ? ('ERRORS: ' + errs.join(' | ')) : 'clean');
}

async function whoami() {
  try { return await evalIn(`(window.app && app.session && app.session.user) ? app.session.user.username() : null`); }
  catch { return null; }
}

// ============ GUEST surfaces (no cookie) ============
await clearCookies();
await capture('plans', FORUM + '/plans');
await capture('seller-profile', FORUM + '/u/' + SELLER_USERNAME + '/seller', 3500);
// Hover the store badge to surface the popover. Use a real CDP mouse move so
// the CSS :hover state actually fires, plus focus() as a fallback.
try {
  const rect = await evalIn(`(()=>{const el=document.querySelector('.MpSellerProfile-storeBadge');if(!el)return null;try{el.focus();}catch(e){}const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,found:true};})()`);
  if (rect && rect.found) {
    await sess('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(rect.x), y: Math.round(rect.y) });
    await sess('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(rect.x) + 1, y: Math.round(rect.y) + 1 });
  } else {
    log('badge hover: badge not found');
  }
} catch (e) { log('badge hover err', e.message); }
await sleep(700);
{
  errorBucket = [];
  const r = await sess('Page.captureScreenshot', { format: 'png' });
  const p = join(SHOTS, 'seller-popover.png');
  await writeFile(p, Buffer.from(r.data, 'base64'));
  results.push({ name: 'seller-popover', url: '(hover on seller-profile)', file: p, size: Buffer.from(r.data, 'base64').length, errors: [] });
  log('shot seller-popover');
}
await capture('reviews-tab', FORUM + '/u/' + REVIEWER_USERNAME + '/reviews', 3500);

// ============ SELLER session ============
await clearCookies();
await setCookie();
await capture('_seller-login-check', FORUM + '/', 2500);
const sellerWho = await whoami();
log('seller session whoami =', sellerWho);
await capture('my-store', FORUM + '/my/store', 3500);
await capture('my-products', FORUM + '/my/products', 3500);

// ============ ADMIN session (same user, has admin) ============
await clearCookies();
await setCookie();
await capture('_admin-login-check', FORUM + '/admin', 4000);
const adminWho = await whoami();
log('admin session whoami =', adminWho);

// Drive the marketplace ExtensionPage tabs via m.route.set on the ?tab= query.
async function gotoAdminTab(tab, name) {
  errorBucket = [];
  try {
    await evalIn(`(()=>{const base=app.route('extension',{id:'ramon-marketplace'});const href=${JSON.stringify(tab)}==='dashboard'?base:base+'?tab='+${JSON.stringify(tab)};m.route.set(href);return href;})()`);
  } catch (e) { log('route err', e.message); }
  await sleep(3500);
  const r = await sess('Page.captureScreenshot', { format: 'png' });
  const p = join(SHOTS, name + '.png');
  await writeFile(p, Buffer.from(r.data, 'base64'));
  const errs = [...new Set(errorBucket)];
  results.push({ name, url: '?tab=' + tab, file: p, size: Buffer.from(r.data, 'base64').length, errors: errs });
  log('shot', name, errs.length ? ('ERRORS: ' + errs.join(' | ')) : 'clean');
}

// Make sure we're on the marketplace extension page first.
errorBucket = [];
await evalIn(`m.route.set(app.route('extension',{id:'ramon-marketplace'}))`);
await sleep(3500);
await gotoAdminTab('sellers', 'admin-sellers');
await gotoAdminTab('plans', 'admin-plans');
await gotoAdminTab('products', 'admin-products');

// ============ Report ============
console.log('\n===== RESULTS JSON =====');
console.log(JSON.stringify({ sellerWho, adminWho, results }, null, 2));

ws.close();
edge.kill();
await sleep(500);
try { await rm(profile, { recursive: true, force: true }); } catch (e) {}
console.log('DONE');
