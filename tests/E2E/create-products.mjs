#!/usr/bin/env node
/**
 * Creates one product of EVERY type for the full-matrix E2E run.
 * Reuses the injected developer tokens in .e2e-tokens.json.
 * Writes the created ids to .e2e-products.json.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAsBlob } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.API_BASE || 'https://alegatest.alega.com.br/api';
const tokens = JSON.parse(await readFile(join(__dirname, '.e2e-tokens.json'), 'utf8'));
const ADMIN = tokens['ramon-admin'].token;

const log = (...a) => console.log(...a);

async function api(method, path, body, token = ADMIN) {
  const h = { Authorization: 'Token ' + token };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const r = await fetch(BASE + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let json = null, text = '';
  try { text = await r.text(); json = text ? JSON.parse(text) : null; } catch (e) {}
  return { status: r.status, json, text };
}

async function upload(path, fileField, filePath, fileName, extraFields = {}, token = ADMIN) {
  const form = new FormData();
  const blob = await openAsBlob(filePath);
  for (const [k, v] of Object.entries(extraFields)) form.append(k, String(v));
  form.append(fileField, blob, fileName);
  const r = await fetch(BASE + path, { method: 'POST', headers: { Authorization: 'Token ' + token }, body: form });
  let json = null, text = '';
  try { text = await r.text(); json = text ? JSON.parse(text) : null; } catch (e) {}
  return { status: r.status, json, text };
}

const PDF = join(__dirname, 'fixtures', 'e2e-digital.pdf');
const POOLA = join(__dirname, 'fixtures', 'poolA.zip');
const POOLB = join(__dirname, 'fixtures', 'poolB.zip');

const created = {};
function record(key, res, idKey = 'id') {
  const id = res.json?.data?.[idKey] ?? res.json?.data?.product_id ?? null;
  created[key] = { id, status: res.status, resp: res.json ?? res.text };
  log(`[${key}] status=${res.status} id=${id}`, res.status >= 400 ? JSON.stringify(res.json ?? res.text).slice(0, 200) : '');
  return id;
}

// 1. PHYSICAL
{
  const r = await api('POST', '/marketplace/admin/products', {
    name: '[E2E] Produto Fisico', type: 'physical', price: 30, shipping_cost: 7, stock: 25, active: true,
    description: 'Produto fisico de teste E2E com frete e estoque.',
  });
  record('physical', r);
}

// 2. DIGITAL single file
{
  const r = await api('POST', '/marketplace/admin/products', {
    name: '[E2E] Produto Digital', type: 'digital', price: 12, active: true,
    description: 'Download digital de arquivo unico (PDF).',
  });
  const id = record('digital', r);
  if (id) {
    const up = await upload(`/marketplace/admin/products/${id}/file`, 'file', PDF, 'e2e-digital.pdf', { download_limit: 5, version: '1.0.0' });
    created.digital.upload = { status: up.status, resp: up.json ?? up.text };
    log(`[digital upload] status=${up.status}`, JSON.stringify(up.json ?? up.text).slice(0, 200));
  }
}

// 3. DIGITAL POOL (unique_per_buyer) — upload 2 assets
{
  const r = await api('POST', '/marketplace/admin/products', {
    name: '[E2E] Pool Unico por Comprador', type: 'digital', price: 9, active: true,
    description: 'Pool de assets unicos; uma compra reivindica um asset.',
  });
  const id = record('pool', r);
  if (id) {
    const upA = await upload(`/marketplace/admin/products/${id}/assets`, 'files[]', POOLA, 'poolA.zip');
    const upB = await upload(`/marketplace/admin/products/${id}/assets`, 'files[]', POOLB, 'poolB.zip');
    created.pool.uploadA = { status: upA.status, resp: upA.json ?? upA.text };
    created.pool.uploadB = { status: upB.status, resp: upB.json ?? upB.text };
    log(`[pool uploadA] status=${upA.status}`, JSON.stringify(upA.json ?? upA.text).slice(0, 160));
    log(`[pool uploadB] status=${upB.status}`, JSON.stringify(upB.json ?? upB.text).slice(0, 160));
  }
}

// 4. SERVICE (manual_activation true) + activation fields
{
  const r = await api('POST', '/marketplace/admin/products', {
    name: '[E2E] Servico (ativacao manual)', type: 'service', price: 20, active: true, manual_activation: true,
    description: 'Servico com ativacao manual e campo de checkout.',
  });
  const id = record('service', r);
  if (id) {
    const af = await api('POST', `/marketplace/admin/activation-fields?product_id=${id}`, {
      fields: [{ label: 'Seu dominio', type: 'text', required: true, prompt_at_checkout: true, sort_order: 0 }],
    });
    created.service.fields = { status: af.status, resp: af.json ?? af.text };
    log(`[service fields] status=${af.status}`, JSON.stringify(af.json ?? af.text).slice(0, 200));
  }
}

// 5. COURSE — create Course, then a course product
{
  const c = await api('POST', '/marketplace/admin/courses', {
    title: '[E2E] Curso de Teste', active: true, overview: 'Curso E2E', unlock_threshold_pct: 80,
  });
  const courseId = c.json?.data?.id ?? null;
  created.course_obj = { id: courseId, status: c.status, resp: c.json ?? c.text };
  log(`[course obj] status=${c.status} id=${courseId}`);
  if (courseId) {
    const p = await api('POST', `/marketplace/admin/courses/${courseId}/product`, { price: 15 });
    record('course', p);
  }
}

// 6. BOOK — create Book, then a book product
{
  const b = await api('POST', '/marketplace/admin/books', {
    title: '[E2E] Livro de Teste', authors: 'Autor E2E', format: 'pdf', language: 'pt-BR', active: true, year: 2026,
  });
  const bookId = b.json?.data?.id ?? null;
  created.book_obj = { id: bookId, status: b.status, resp: b.json ?? b.text };
  log(`[book obj] status=${b.status} id=${bookId}`);
  if (bookId) {
    const p = await api('POST', `/marketplace/admin/books/${bookId}/product`, { price: 18 });
    const pid = record('book', p);
    if (pid) {
      const up = await upload(`/marketplace/admin/products/${pid}/file`, 'file', PDF, 'e2e-book.pdf', { download_limit: 5, version: '1.0.0' });
      created.book.upload = { status: up.status, resp: up.json ?? up.text };
      log(`[book upload] status=${up.status}`, JSON.stringify(up.json ?? up.text).slice(0, 160));
    }
  }
}

// 7. PLAN / SUBSCRIPTION (monthly, grants group 16, webhook + notify)
{
  const r = await api('POST', '/marketplace/admin/products', {
    name: '[E2E] Plano Mensal', type: 'digital', price: 25, active: true, billing_cycle: 'monthly',
    is_plan: true, grants_group_id: 16, plan_group_ids: [16],
    plan_notify: true, plan_notify_admin: true,
    plan_webhook_url: 'https://httpbin.org/post', plan_webhook_secret: 'e2ehooksecret',
    plan_email_subject: 'Bem-vindo ao plano E2E', plan_email_body: 'Obrigado por assinar.',
    description: 'Plano mensal que concede grupo e dispara webhook.',
  });
  record('plan', r);
}

// 7b. PLAN one-time (grants group on a paid one-time order — simpler to verify group grant without recurring)
{
  const r = await api('POST', '/marketplace/admin/products', {
    name: '[E2E] Plano Vitalicio (one-time)', type: 'digital', price: 22, active: true, billing_cycle: 'one_time',
    is_plan: true, grants_group_id: 16, plan_group_ids: [16],
    plan_notify: true, plan_notify_admin: true,
    plan_webhook_url: 'https://httpbin.org/post', plan_webhook_secret: 'e2ehooksecret',
    plan_email_subject: 'Plano vitalicio E2E', plan_email_body: 'Acesso concedido.',
    description: 'Plano one-time que concede grupo via ordem paga.',
  });
  record('plan_onetime', r);
}

// 8. SELLER PRODUCT (commission split) — owned by seller id 1
// Created via admin with seller_id is NOT supported by CreateProductController (ignored).
// We create as the seller via the seller API instead, in a separate step using buyer-less seller token (ramon owns seller).
// Here we create via the book-product path which DOES accept seller_id, OR via seller API.
{
  const r = await api('POST', '/marketplace/my/products', {
    name: '[E2E] Produto do Vendedor', type: 'digital', price: 40, active: true,
    description: 'Produto digital do vendedor para exercitar split de comissao.',
  }, ADMIN); // ramon owns seller 1, so my/products creates under seller 1
  const id = record('seller', r);
  if (id) {
    const up = await upload(`/marketplace/my/products/${id}/file`, 'file', PDF, 'e2e-seller.pdf', { download_limit: 5, version: '1.0.0' }, ADMIN);
    created.seller.upload = { status: up.status, resp: up.json ?? up.text };
    log(`[seller upload] status=${up.status}`, JSON.stringify(up.json ?? up.text).slice(0, 160));
  }
}

// 9. BUNDLE (2 products: physical + digital)
{
  const physId = created.physical?.id;
  const digId = created.digital?.id;
  if (physId && digId) {
    const r = await api('POST', '/marketplace/admin/bundles', {
      name: '[E2E] Bundle Fisico+Digital', price: 35, active: true,
      products: [{ product_id: physId, quantity: 1 }, { product_id: digId, quantity: 1 }],
      description: 'Bundle de dois produtos.',
    });
    record('bundle', r);
  } else {
    created.bundle = { error: 'missing component product ids', physId, digId };
    log('[bundle] skipped — missing component ids');
  }
}

await writeFile(join(__dirname, '.e2e-products.json'), JSON.stringify(created, null, 2));
log('\n=== CREATED PRODUCTS SUMMARY ===');
for (const [k, v] of Object.entries(created)) {
  if (k.endsWith('_obj')) continue;
  log(`${k.padEnd(14)} id=${v.id ?? '-'} create=${v.status ?? '-'} ${v.upload ? 'upload=' + v.upload.status : ''} ${v.fields ? 'fields=' + v.fields.status : ''}`);
}
