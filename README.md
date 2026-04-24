# Marketplace — Flarum v2

Extensão completa de loja virtual para Flarum v2, adaptada do projeto *melody-masters-online-store*.
Namespace: `Ramon\Marketplace`.

## Recursos

- Catálogo de produtos **físicos e digitais** com categorias hierárquicas
- Carrinho persistido (sessão para visitantes, banco para usuários logados)
- Checkout com Stripe (Checkout Session + webhook)
- Pedidos, limites de download e logs por download
- Avaliações com estrelas (opcional: exigir compra)
- Frete grátis a partir de valor configurável
- Painel admin completo: Dashboard com KPIs e atividade recente, CRUD de produtos/categorias, gestão de pedidos/clientes, settings
- Moeda e separadores totalmente configuráveis no admin
- Reaproveita os tokens de design da extensão Avocado

## Instalação

```bash
cd flarum/
composer require ramon/marketplace:*@dev
php flarum extension:enable ramon-marketplace
php flarum migrate
```

Para build do JS:

```bash
cd workbench/marketplace/js
npm install
npm run build
```

## Configuração do Stripe

1. Admin → Marketplace → Configurações → Stripe
2. Habilite a integração, cole as chaves (publishable + secret)
3. No dashboard do Stripe, adicione um endpoint de webhook para:
   `https://seu-forum.tld/api/marketplace/stripe/webhook`
4. Eventos a escutar: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `checkout.session.async_payment_failed`
5. Cole o signing secret (`whsec_...`) em "Segredo do webhook"

## Estrutura

```
marketplace/
├── composer.json           → requer flarum/core ^2 e stripe/stripe-php ^15
├── extend.php              → rotas, frontend, settings serializados ao forum, CSRF exempt no webhook
├── icon.svg
├── migrations/             → 9 migrations (categories, products, digital_products, orders, order_items, reviews, cart_items, download_logs, settings defaults)
├── src/
│   ├── MarketplaceServiceProvider.php
│   ├── Category.php / Product.php / DigitalProduct.php / Order.php / OrderItem.php / Review.php / CartItem.php / DownloadLog.php
│   ├── Service/  → CartManager, CurrencyFormatter, StripeCheckout
│   └── Api/Controller/
│       ├── (public)   ListProducts, ShowProduct, ListCategories, cart CRUD, CreateCheckout, OrderStatus, StripeWebhook, ListMyOrders, ShowOrder, ListDownloads, DownloadDigital, reviews CRUD
│       └── Admin/     DashboardStats, ActivityFeed, products CRUD + uploads, categories CRUD, orders list/show/update, customers list
├── js/src/
│   ├── common/utils/   api, currency, cartStore
│   ├── forum/          index + ShopPage, ProductPage, CartPage, CheckoutPage, CheckoutSuccessPage, MyOrdersPage, OrderDetailPage, DownloadsPage
│   └── admin/          index + Dashboard, Products (+ FormModal), Categories, Orders, OrderDetail, Customers, Settings
├── less/
│   ├── common/   tokens (reaproveita vars Avocado) + badges
│   ├── forum/    shop, product, cart, checkout, orders, header
│   └── admin/    layout + dashboard + tabelas
└── locale/     en.yml, pt-BR.yml
```

## Armazenamento

- Imagens de produtos: `public/assets/marketplace/`
- Arquivos digitais (privados): `storage/marketplace/digital/`

## Endpoints

Públicos / autenticados:
- `GET  /api/marketplace/products[?search=&category=&type=&sort=]`
- `GET  /api/marketplace/products/{id}`
- `GET  /api/marketplace/categories`
- `GET/POST/PATCH/DELETE /api/marketplace/cart[/items[/{id}]]`
- `POST /api/marketplace/checkout`
- `GET  /api/marketplace/checkout/{id}`
- `POST /api/marketplace/stripe/webhook` *(CSRF isento)*
- `GET  /api/marketplace/my/orders[/{id}]`
- `GET  /api/marketplace/my/downloads`
- `GET  /api/marketplace/download/{orderItem}`
- `GET/POST/DELETE /api/marketplace/products/{id}/reviews`

Admin (exige `isAdmin`):
- `GET  /api/marketplace/admin/stats`
- `GET  /api/marketplace/admin/activity`
- CRUD `/api/marketplace/admin/{products|categories|orders}`
- `GET  /api/marketplace/admin/customers`
- `POST /api/marketplace/admin/products/{id}/image`
- `POST /api/marketplace/admin/products/{id}/file`

## Licença

MIT © 2026 Ramon Guilherme
