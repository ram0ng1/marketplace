# Referência técnica do Marketplace

Conteúdo detalhado movido do README. Visão geral e instalação ficam lá.

## Funcionalidades principais

### Loja & catálogo
- **Tipos de produto**: `digital` (download), `physical` (com estoque + frete),
  `service` (sem entrega de arquivo — apenas registro de acesso),
  **`digital + unique_per_buyer`** (pool de tickets/códigos — ver seção Pool).
- **Toggles independentes por tipo** (Admin → Configurações → Tipos de produto):
  ligar/desligar `physical`, `digital`, `pool` separadamente. Tipo desligado
  some da loja, do checkout e da página de detalhe (mas continua no DB).
  Permite, por exemplo, configurar uma "loja só de ingressos" desligando os
  outros dois. Bundles que contêm produto de tipo desabilitado também somem
  automaticamente.
- **Categorias hierárquicas** com slug e ícone — categorias filtradas pelos
  toggles acima (categoria `physical` some quando físicos estão off).
- Página `/shop` (Discover) com busca, filtros por tipo/categoria, ordenação,
  paginação por scroll.
- Página individual de produto (`/extension/:vendor/:name`, `/item/:slug`,
  `/product/:id` — legacy).
- **OG image dinâmica** gerada via GD (`og.png` por produto, cache 1h).

### Carrinho & checkout
- Carrinho de sessão (cookie) ou vinculado ao usuário logado.
- Bundles entram como linha única, expandem em N OrderItems no checkout.
- **Stripe Checkout** (modo `payment` para one-time, `subscription` para mensais
  /anuais). Mixed cart é bloqueado.
- **Cupons** (% ou valor fixo) sincronizados 1:1 com Stripe — funcionam tanto
  em one-time quanto em assinaturas (zera 1ª fatura via `duration: once`).
- Suporte a `coupon_code`, `new_users_only`, `max_redemptions`,
  `starts_at`/`expires_at`.
- **Repasse de taxa Stripe ao cliente** (gross-up: `(net+fixed)/(1-pct) - net`)
  via setting opcional.
- **Ciclo dual mensal × anual**: produtos recorrentes podem ter dois preços
  (mensal e anual). Cliente escolhe na página do produto; o `selected_cycle`
  trafega CartItem → OrderItem → Stripe (line item usa `stripe_price_id` ou
  `stripe_price_id_yearly` conforme seleção). Webhook resolve produto por
  qualquer um dos dois Price IDs.
- **Anti-duplicação em todos os fluxos** (Stripe, grátis, offline):
  - `CartManager::add`/`addBundle` rejeitam se o cliente já tem uma
    Subscription ativa/em graça do produto, ou um OrderItem digital/service
    pago e não-revogado. Retorna `error: "already_owned"` (ou
    `bundle_already_owns:Nome` se for um item dentro de bundle).
  - `CreateCheckoutController` re-valida antes de criar Order — pega itens
    que ficaram de carrinhos antigos (de antes da compra). Retorna 422 com
    a lista `duplicates: [...]`.
  - Físicos ficam fora — `stock>0` permite re-compra (unidades adicionais).
- **Reativação de assinatura cancelada**: `POST /api/marketplace/my/
  subscriptions/{id}/reactivate` desfaz o `cancel_at_period_end` (Stripe +
  banco). UI mostra um aviso "Assinatura cancelada" + botão "Reativar"
  enquanto a sub estiver vigente mas com cancelamento agendado.

### Pacotes Composer
- Repositório Composer privado embutido em `/api/marketplace/composer/packages.json`.
- Auth via HTTP Basic / Bearer com **PackageToken** por usuário.
- Download via `/api/marketplace/composer/download/{orderItem}.zip`.
- Licença `mp_lic_…` gerada por OrderItem ou Subscription, validada pelo
  cliente em `/api/marketplace/license/check`.
#### Pós-processamento ao subir o ZIP (admin)
1. Normaliza separadores de path (Windows `\` → Unix `/`).
2. **Injeta** `<root>/.marketplace/license.php` — validador completo
   (HTTP call ao `/api/marketplace/license/check`, cache local 6h,
   fail-closed após 12h sem rede + sem cache).
3. **Injeção INLINE no `extend.php` original** (não cria arquivos
   extras nem renomeia): usa o tokenizer do PHP (`token_get_all`)
   para localizar:
   - O fim do bloco de `namespace` + `use` declarations top-level →
     insere `require_once __DIR__ . '/.marketplace/license.php';`
     logo depois.
   - O `return [...]` top-level → envolve o valor de retorno em
     `\MpLicense_<hash>\gate(...)`. Inválido → `gate()` retorna `[]`
     e a extensão fica "morta" no Flarum do cliente.

   Funciona com `extend.php` complexos: helpers/funções, classes,
   constantes, condicionais, closures aninhadas — tudo preservado
   intacto. O parser valida o resultado antes de gravar.

   **Fallback automático**: se o tokenizer não conseguir identificar
   pontos de injeção seguros (estrutura inesperada), o sistema cai
   pra estratégia "shim" (renomeia `extend.php` → `extend.original.php`
   e cria um wrapper). Garante que todo ZIP recebe a proteção.
4. Minifica todos os `.php` via `php_strip_whitespace`.
5. Recompacta o ZIP.

#### Per-download (`ComposerDownloadController`)
Cada `composer require` resolve a license_key específica do cliente
(do `OrderItem` one-time OU da `Subscription` ativa) e:

1. Abre o ZIP, encontra `.marketplace/license.php`.
2. Substitui `{{LICENSE_KEY}}` pela chave real do cliente.
3. **Obfuscação multi-camada** via `LicenseObfuscator` service, com
   mutação per-download:
   - **Strip de comentários e whitespace** via tokenizer (`token_get_all`)
     — defesa em profundidade: doc-blocks identificáveis ("Marketplace
     License Validator", etc) NUNCA entram no payload base64. Mesmo se
     o atacante decifrar o XOR, o conteúdo decodificado é só código
     mínimo, sem pistas de origem.
   - XOR com chave aleatória de 32 bytes (única por download).
   - Resultado em base64.
   - Chave XOR fragmentada em 4 pedaços base64 — `grep -E
     '[A-Za-z0-9+/=]{50,}'` no servidor do cliente não acha a chave
     inteira de uma vez.
   - Loader gerado com nomes de variáveis pseudo-aleatórios — cada
     download tem código literalmente diferente, ferramentas
     automatizadas não casam por padrão fixo.
4. Re-escreve, cacheia por `(orderItem_id, key_hash, mtime)` em
   `storage/marketplace/personalized/<hash>.zip` — evita
   reprocessamento em downloads subsequentes do mesmo cliente.

#### Visualização admin do histórico de versões

`Admin → Produtos → editar produto → Arquivos & versões`. Lista todas as
versões com botões de ação por linha. Dois ícones de download:

- **`fa-download` (Original)**: ZIP exato do disco
  (`storage/marketplace/digital/`). Sem `LICENSE_KEY` injetada, sem
  obfuscação. Ideal para backup e inspeção.
- **`fa-shield-alt` (Ofuscado)**: ZIP processado pelo mesmo pipeline
  do download de cliente, mas com a chave demo
  `ADMIN_PREVIEW_KEY_NOT_VALID` (não passa em `/license/check` em
  servidor algum). Permite ao admin inspecionar exatamente o que o
  cliente recebe — sem precisar sequestrar token Composer dele.
  Cacheado em bucket separado: `storage/marketplace/admin-preview/`
  (nunca colide com o cache de cliente real).

**Proteções**:
- Endpoint estende `AbstractAdminController` (checa `isGuest()` 401 +
  `isAdmin()` 403).
- Rate limit **30 downloads / 5 min** por admin via cache.
- Audit log em `flarum.log` com `actor_id`, `product_id`, `version` e
  `variant`.
- `basename()` em filepaths (anti path-traversal).
- `Content-Disposition` sanitizado (anti header-injection) com sufixo
  `-obfuscated.zip` na variant ofuscada.
- `Cache-Control: private, no-store` + `X-Content-Type-Options: nosniff`.

#### Anti-fake-server: assinatura Ed25519

`/license/check` agora retorna `{payload, signature}` em vez do JSON
direto:

- `payload` = JSON canônico dos campos (`valid`, `reason`, `checked_at`,
  etc).
- `signature` = `sodium_crypto_sign_detached(payload, secretKey)` em
  base64.

O servidor mantém um par Ed25519 (gerado uma vez na primeira chamada,
persistido em `marketplace.sig_keypair_b64`). A chave **pública** é
embutida no stub via `{{SIGNATURE_PUBLIC_KEY}}` no upload do ZIP. O
stub valida via `sodium_crypto_sign_verify_detached` antes de aceitar
qualquer resposta.

> **⚠️ Proteção do par Ed25519 em repouso — defina `marketplace_key`**
>
> O blob `marketplace.sig_keypair_b64` é cifrado com envelope
> XChaCha20-Poly1305. A chave de envelope é derivada (HKDF-SHA256) de
> `marketplace_key` em `config.php` — um segredo de alta entropia que
> vive **fora** da tabela `settings`.
>
> A extensão provisiona `marketplace_key` automaticamente na primeira
> assinatura, **desde que `config.php` seja gravável** pelo processo web.
> Em containers e hosts compartilhados onde `config.php` é somente-leitura,
> esse provisionamento falha e a chave de envelope cai num **modo legado
> fraco**, derivado apenas da URL pública e do base path do fórum — ambos
> informação pública. Nesse modo, quem conseguir ler a tabela `settings`
> (via qualquer falha SQL) consegue recuperar a chave privada e forjar
> respostas de `/license/check`.
>
> **Em produção, defina manualmente** em `config.php`:
>
> ```php
> 'marketplace_key' => '<saída de: base64 de 32 bytes aleatórios>',
> // gere com: php -r "echo base64_encode(random_bytes(32));"
> ```
>
> O estado da chave é exposto em **Admin → Marketplace → Licenças**
> (modo `strong` vs `legacy`); o modo legado também emite um aviso no
> log do fórum no boot.

**Mata os seguintes ataques:**
- DNS poisoning apontando o domínio do marketplace pra IP atacante.
- HTTP proxy local capturando + reescrevendo a request `/license/check`.
- Man-in-the-middle TLS quebrado (CA comprometida etc).

Em todos esses casos, o atacante recebe a request, mas não tem a chave
**privada** pra forjar uma assinatura aceita pelo stub. Sem assinatura
válida, o stub trata como `null` e cai no fluxo fail-closed.

#### Anti-tampering do cache local

Cache em `/tmp/marketplace-license/<hash>.json` agora é assinado com
HMAC-SHA256 usando `(license_key + salt-fixo-embutido)`:

```
{...payload json...}
<sha256 hex>
```

Atacante com acesso ao /tmp não consegue editar `ok: true` no JSON pra
estender acesso — qualquer alteração invalida o HMAC e o stub trata
como cache miss, força re-validação remota.

#### Detecção de domínio com fallback CLI

`detectDomain()` no stub tenta nessa ordem:
1. `$_SERVER['HTTP_HOST']` (request HTTP normal)
2. `$_SERVER['SERVER_NAME']` (HTTP atrás de reverse proxy raro)
3. `gethostname()` (CLI — `composer require`, scripts batch)

Garante que `composer require` em CLI também identifica a máquina pra
domain-lock — antes ficava com `domain=''` e nunca fixava.

#### Cleanup pré-empacotamento

`ZipPostProcessor::stripUnwantedFiles()` remove no upload:

- **Sourcemaps** (`*.map`): expõem o source TS/LESS original do bundle
  webpack.
- **Arquivos LICENSE permissivos** (`LICENSE`, `LICENCE`, `COPYING`,
  `MIT-LICENSE`, `LICENSE.md`, `LICENSE.txt`): manter MIT/Apache num
  pacote vendido como proprietário é contradição legal.

#### Anti-extração: domain-lock

Mesmo que o cliente reverse-engineere a obfuscação e extraia a
license_key, ela é **inútil em outro servidor**:

- Na primeira chamada ao `/api/marketplace/license/check` com um
  domínio "real" (não `localhost`/`*.test`/`*.local`), o marketplace
  **fixa** o `license_domain` na licença.
- Chamadas subsequentes com domínio diferente retornam
  `valid: false, reason: domain_mismatch` E o evento é logado em
  warning level (admin investiga via Flarum logs).
- Domínios dev (`localhost`, `127.0.0.1`, `*.test`, `*.local`,
  `*.localhost`) são whitelisteados — várias máquinas de
  desenvolvimento podem usar a mesma chave.
- Cliente que troca de servidor legitimamente precisa pedir reset
  ao admin (revoga a chave atual + regenera em `/my/packages` ou
  na página da assinatura).

**Resultado combinado**: cada cliente recebe ZIP com **a chave dele
embutida e ofuscada**, atrelada ao domínio que ele instalou. Sem
configuração no `config.php` ou `.env`. Para trocar de domínio,
admin revoga + cliente reinstala via Composer.

**Importante: a obfuscação NÃO é criptografia.** Atacante determinado
consegue extrair (PHP roda no servidor do cliente). A defesa real é
o domain-lock + revogação remota: chave extraída só funciona no
domínio onde foi originalmente ativada. Para proteção mais forte
(bytecode binário), use ionCube/SourceGuardian sobre os arquivos PHP
do pacote — não está integrado por default.

**O vendedor não escreve validação alguma** — o source da extensão
fica completamente limpo (veja `workbench/hello-flarum` como exemplo
de extensão "vazia" que recebe a validação injetada). Admin vê
progresso visual em 3 etapas (upload → análise/injeção → concluído).

### Licenças & push
- Comando `marketplace:sync-licenses` agendado a cada minuto (via
  `schedule:run`): consulta estado no Stripe, expira por tempo, e dispara
  push HTTP para o Flarum do cliente revogar a extensão imediatamente.
- Modo daemon: `--watch --interval=60` (alternativo ao cron).

### Bundles
- Combinação de 2+ produtos one-time num pacote com preço único.
- Card no mesmo grid de produtos, com chips "Pacote", "−X%" e preço de lista.
- Página dedicada `/bundle/:slug` com banner explicativo.
- No checkout, expande em N OrderItems com preço **rateado proporcionalmente**.
- **Filtragem automática**: bundle some da loja (e do detalhe) se contém
  qualquer produto cujo tipo (`physical`, `digital`, `pool`) está desligado
  — evita oferecer pacote que o cliente não consegue completar no checkout.

### Pool — tickets / códigos únicos por comprador
Subtipo de `digital` ativado pelo toggle `unique_per_buyer` no produto.
Cada compra entrega **um arquivo distinto** de um pool pré-uploadado pelo
admin — ideal para ingressos digitais, códigos serial, chaves de licença
únicas, vouchers, etc.

- **Pool inventory** (Admin → Marketplace → **Pool**): página dedicada de
  controle de estoque com cards de overview (disponíveis/entregues/baixos/
  esgotados), filtros (todos/baixo/esgotado) e barra de progresso por
  produto. Drill-in pra gerenciar arquivos individuais.
- **Upload multi-arquivo** com dropzone (drag & drop). Cada arquivo vira
  um asset distinto (`marketplace_digital_assets`). Pré-gere os ingressos
  com QR codes únicos (ex: 100 PDFs) e faça upload em lote.
- **Atomicidade do claim**: `UPDATE ... LIMIT 1` com `UNIQUE INDEX` em
  `claimed_by_order_item_id` — sem race condition mesmo com 100+ compras
  simultâneas.
- **OrderObserver**: claim acontece **automaticamente** quando o pedido
  vira `payment_status=paid`, em qualquer caminho (Stripe webhook, free
  order, admin marca manualmente). Sem "estoque fantasma" entre compra e
  visualização.
- **Estoque visível na loja**: chip `MpChip--pool` no card mostra
  "X restantes" / "Esgotado". Pool zerado bloqueia novas compras.
- **Quantity > 1**: cliente pode comprar N ingressos de uma vez. O
  `CreateCheckoutController` divide em N OrderItems (1:1 com asset). Cap
  pelo `pool_available` em todos os pontos (ProductPage, CartPage,
  CartManager::add e ::update).
- **Refund automático em pool exhausted** (Stripe): se o pool zerar entre
  o pagamento e o webhook, o `StripeWebhookController::handleClaimFailures`
  dispara `Refund::create` no PaymentIntent (parcial ou total) e envia
  e-mail "Estoque esgotado — reembolso processado" ao cliente. Order vira
  `Refunded` se TODOS os items falharam.
- **Asset release ao cancelar**: marcar o pedido como `Cancelled`/
  `Refunded` no admin libera o asset de volta pro pool (recicla).

#### TicketPage — visualização do ingresso pelo cliente
Acesso em `/my/ticket/{order_item_id}` (auth required, ownership checada).

- **QR code** gerado client-side (lib `qrcode`) apontando pra magic-link
  de download.
- **Magic-link assinado**: URL `/api/marketplace/asset?token=…&expires=…&sig=…`
  — HMAC-SHA256 sobre `token|expires` com secret auto-gerado em
  `marketplace.ticket_signing_secret`.
- **TTL configurável** (`marketplace.ticket_link_ttl`, default 360s = 6 min):
  cada vez que o cliente abre `/my/ticket`, gera URL nova. Print/share do
  QR antigo expira em poucos minutos — proteção contra vazamento.
- **Countdown ao vivo** com cor laranja-warning quando faltam <60s e
  auto-refresh quando chega em 0 (busca novo link sem reload).
- **Sem download_limit** pra pool — link funciona ilimitadas vezes
  enquanto válido (ingressos precisam ser re-baixáveis).
- Botões: "Baixar documento" (target=_blank), "Copiar link", botão
  manual ⟳ pra regenerar.

### Assinaturas
- Modelo `Subscription` espelhado com Stripe.
- **Cadastro manual de cliente legado** com auto-criação de Customer +
  Subscription no Stripe em modo `trialing` (zero cobrança imediata; cobra
  apenas na próxima renovação).
- E-mail informativo opcional ao cliente após cadastro manual.
- Status `active`, `trialing`, `past_due`, `canceled`, `incomplete_expired`,
  `unpaid` (`canceled` US e `cancelled` UK ambos aceitos para retrocompat).
- **Cancelamento agendado vs imediato**: `DELETE /my/subscriptions/{id}` com
  `immediate: true` cancela na hora; sem flag, agenda pro fim do ciclo
  (`cancel_at_period_end=true`) — cliente mantém acesso até `current_period_end`.
- **Reativação**: `POST /my/subscriptions/{id}/reactivate` reverte o
  cancelamento agendado (Stripe + banco). Só funciona enquanto a sub está
  vigente; depois do `current_period_end` o cliente precisa assinar de novo.

### Notificações por e-mail
- Sistema usa o **Mailer do Flarum** (qualquer driver SMTP configurado em
  Admin → E-mail).
- Tipos: `renewal_reminder`, `subscription_expired`, `welcome`, `manual_welcome`.
- Comando `marketplace:send-reminders` agendado diariamente às 09:00 UTC.
- Histórico completo em `marketplace_notifications` por cliente — admin vê
  no painel via "Histórico de notificações".

### Reviews
- 1-5 estrelas + comentário opcional, com setting `require_purchase_to_review`.
- Editáveis pelo autor; deletáveis pelo autor ou admin.

### Moeda & i18n
- **Conversão automática por locale**: `formatMoney()` no front usa
  `Intl.NumberFormat` com o locale do usuário. Usuário em `pt-BR` vê
  `R$ 1.700,00`; em `en/en-*` vê `$340.00` (conversão BRL→USD pela taxa
  configurável em **Admin → Configurações → Moeda → Conversão de moeda**,
  default `0.20`). A loja **continua armazenando e cobrando em BRL** via
  Stripe — a conversão é só visual.
- **Tradução do Stripe Checkout**: line items dinâmicos ("Frete",
  "Taxa de processamento") usam `TranslatorInterface` do Flarum no
  `StripeCheckout`, então a página externa do Stripe aparece no idioma
  do cliente automaticamente.
- **Locales completas em pt-BR e en**: 984 chaves em ambos os arquivos,
  cobrindo loja, painel admin (forms), checkout, modais e mensagens de erro.

### Auto-criação Stripe Price ID anual
- Quando o admin marca "Permitir cliente escolher mensal × anual" e define
  `price_yearly`, o `StripeCheckout::syncStripePrice()` cria/atualiza
  AMBOS os Prices automaticamente (`stripe_price_id` mensal +
  `stripe_price_id_yearly`) — sem precisar abrir o dashboard do Stripe.
  Ao desligar dual-billing, o Price anual antigo é desativado.
- Taxa de processamento (`stripe_fee_passthrough`) também é cobrada em
  **subscriptions**: line item recorrente inline (`price_data` +
  `recurring.interval`) alinhado ao ciclo dominante. Antes só funcionava
  em one-time orders.

### API JSON:API (resources do Flarum 2.x)

Além dos endpoints `/api/marketplace/*` (JSON simples, contrato do frontend e do
`PreloadPageData`), as entidades públicas de maior tráfego expõem resources
`Flarum\Api\Resource\AbstractDatabaseResource`, registrados com
`Extend\ApiResource` em `extend.php` — o ponto de extensão para terceiros
(`->fields()`, `->endpoint()`, `->sorts()`), com sparse fieldsets, `include`,
`sort` e `page[limit|offset]` negociados pelo core. Todos somente leitura.

| Rota | Resource | Notas |
| --- | --- | --- |
| `GET /api/marketplace-products[/{id}]` | `ProductResource` | mesmo escopo da loja (toggles, kill-switch multivendedor, visibilidade pública); `filter[q\|category\|type\|tag\|featured\|book\|pool]`; sorts `price`, `name`, `createdAt`, `bumpedAt`, `trending`; `include=category` |
| `GET /api/marketplace-categories[/{id}]` | `CategoryResource` | esconde tipos desligados; `productsCount` agregado em lote; `include=parent` |
| `GET /api/marketplace-plans[/{id}]` | `PlanResource` | só `is_plan` do admin, ativo e público; `isCurrent` por ator; `include=grantsGroup`; sujeito ao kill-switch `marketplace.plans_enabled` (FeatureGateMiddleware) |
| `GET /api/marketplace-orders[/{id}]` | `OrderResource` | exige login; escopo duro por `user_id` do ator (outro usuário recebe 404); `include=items,items.product` |
| (só via include) | `OrderItemResource` | sem endpoints próprios; escopo repete a posse do pedido |

### Painel admin
- Tabs: **Dashboard**, **Produtos**, **Pool**, **Pacotes Composer**,
  **Licenças**, **Categorias**, **Pedidos**, **Assinaturas**, **Cupons**,
  **Bundles**, **Clientes**, **Configurações**.
- **Modal de produto com 6 abas dinâmicas**: `Básico` / `Mídia` /
  `Entrega` (só digital regular ou serviço) / `Pool` (só digital) /
  `Faturamento` / `Versões` (só Composer puro). A visibilidade respeita
  o tipo do produto e flags — admin não vê opções que não fazem sentido
  pro produto que está editando.
- **Busca live** em todas as views admin (Produtos, Pedidos, Assinaturas,
  Licenças, Pacotes, Pool) com debounce de 250ms — sem precisar Enter.
  Backend de produtos busca em `name` + `slug` + `package_name`.
- Forms didáticos com fieldsets numerados, hints contextuais e preview ao vivo
  (cupom % e bundle savings).
- **Stripe alternate key** (Configurações → Stripe → "Chave secreta
  alternativa"): pra cancelar assinaturas órfãs após migração test↔live.
  Quando uma operação Stripe retorna `resource_missing`, o sistema retenta
  com a alt key automaticamente.

---

## Cron / agendamento

Configure no SO:

```cron
* * * * * cd /caminho/flarum && php flarum schedule:run >> /dev/null 2>&1
```

Isso dispara automaticamente:
- `marketplace:sync-licenses` (every minute) — sincroniza Stripe, revoga
  expiradas, push imediato pra clientes.
- `marketplace:send-reminders` (daily 09:00 UTC) — manda lembretes de
  renovação e avisos de expiração.

Alternativa: `php flarum marketplace:sync-licenses --watch --interval=60`
sob supervisor (systemd / pm2). Não cobre `send-reminders`.

---

## Modelo de dados

```
marketplace_products              produtos do catálogo
                                  (com price_yearly + stripe_price_id_yearly
                                   pra ciclo dual; is_saas pra TTL menor;
                                   unique_per_buyer pro modo pool;
                                   screenshots json pra galeria;
                                   trending_score materializado pelo
                                   marketplace:refresh-trending)
marketplace_categories            árvore de categorias
marketplace_digital_products      arquivo digital atual + version corrente
                                  (modo digital regular)
marketplace_digital_versions      histórico de versões (Composer)
marketplace_digital_assets        pool de arquivos únicos (modo pool)
                                  — cada row é 1 ticket com download_token
                                   HMAC-assinado, claimed_by_order_item_id
                                   UNIQUE pra evitar double-claim
marketplace_orders                pedido (one-time ou subscription start)
marketplace_order_items           item do pedido (bundle_id se de bundle,
                                   selected_cycle pra ciclo dual)
marketplace_cart_items            cart sessão/usuário (bundle_id +
                                   selected_cycle pra ciclo dual)
marketplace_subscriptions         espelho Stripe + license_key
marketplace_tokens                Composer tokens por user
                                  (token_hash sha256 + preview "mp_xxx…wxyz";
                                   plaintext NUNCA persistido)
marketplace_reviews               1-5 estrelas + comentário
marketplace_download_logs         auditoria de downloads
marketplace_coupons               cupons % ou fixed
marketplace_coupon_redemptions    quem usou cupom em qual pedido
marketplace_bundles               pacote de produtos
marketplace_bundle_products       pivot bundle ↔ produto
marketplace_notifications         log de e-mails enviados (sent/failed)
```

---

## Comandos console

```bash
php flarum marketplace:sync-licenses                  # uma rodada
php flarum marketplace:sync-licenses --watch          # daemon loop
php flarum marketplace:sync-licenses --watch -i 30    # interval 30s

php flarum marketplace:send-reminders                 # uma rodada de e-mails

php flarum marketplace:cleanup-zips                   # apaga ZIPs personalizados >7 dias
php flarum marketplace:cleanup-zips --days=14         # idade mínima customizada
php flarum marketplace:cleanup-zips --dry-run         # lista o que seria apagado

php flarum marketplace:repair-integrity --dry-run     # lista ZIPs cujo mapa de integridade diverge dos bytes
php flarum marketplace:repair-integrity               # refaz o mapa (rodar 1x após atualizar de <= 0.5.12)

php flarum marketplace:refresh-trending               # recalcula products.trending_score (vendas pagas 30d)

php flarum marketplace:debug-packages                 # dump packages.json
php flarum marketplace:debug-shop-path                # mostra rotas geradas
```

Schedule automático (via `php flarum schedule:run` no cron):
- `marketplace:sync-licenses` — a cada minuto (sync Stripe + revogações + push)
- `marketplace:send-reminders` — diariamente às 09:00 UTC
- `marketplace:cleanup-zips` — diariamente às 03:00 (cache de downloads >7d)
- `marketplace:refresh-trending` — a cada 15 minutos (materializa a ordenação "em alta";
  a listagem lê a coluna indexada `trending_score` em vez de uma subquery por linha)

---

## Segurança

- **Path traversal**: todos os file ops em `storage/marketplace/digital/` e
  `public/assets/marketplace/` aplicam `basename()` antes de concatenar.
- **Upload de imagens**: limite 5 MB + whitelist de extensões + validação de
  MIME real via `finfo` (bloqueia .php renomeado pra .jpg).
- **Header injection**: `Content-Disposition` sanitizado (remove CR/LF/aspas).
- **Authorization**: todos os controllers em `src/Api/Controller/Admin/`
  estendem `AbstractAdminController` (checa `isAdmin`); endpoints "minhas
  X" checam `isGuest()` + `user_id === actor->id`.
- **CSRF exempt**: apenas em endpoints que precisam (Stripe webhook com
  signature, Composer com Basic auth, license check com chave).
- **Stripe webhook**: signature obrigatória via secret.
- **Rate limiting**: usa o throttle padrão do Flarum (`Flarum\Api\Middleware\
  ThrottleApi`).
- **SQL**: 100% via Eloquent ORM. Os 2 `whereRaw` existentes usam placeholders.
- **XSS**: zero `m.trust()` ou `innerHTML` no frontend (Mithril auto-escape).
- **Anti-duplicação**: `CartManager::add` e `CreateCheckoutController` checam
  `ownsProduct()` antes de qualquer mutação. Cobre Stripe, free orders e
  fluxo offline. Bundles falham se QUALQUER componente for owned.
- **Domain-lock de licença**: primeira chamada de `/license/check` fixa
  `license_domain`. Domínio diferente → 403 com `domain_mismatch` (sem vazar
  qual domínio está fixado, pra atacante com a chave não saber onde testar).
  Admin libera via `unlock_domain` action no painel.
- **Cooldown de regenerate**: 24h por (scope, id) via cache — bloqueia abuso
  de rotação repetida da chave.
- **Rate-limit de cupons**: `ValidateCouponController` limita 20 tentativas
  por IP+ator a cada 60s — bloqueia brute-force de códigos.
- **PackageToken hash + preview**: tokens Composer **nunca** vivem em
  plaintext no DB — só `token_hash` (SHA-256 hex) + `preview`
  ("mp_xxxx…wxyz") pra exibir na lista. Plaintext é retornado UMA VEZ no
  `CreateTokenController` (estilo GitHub PAT). Lookup em `ComposerAuth`
  faz `hashToken($input)` e compara com `token_hash` indexado. Vazamento
  de DB **não** compromete tokens ativos.
- **Stripe error sanitizado**: `getMessage()` do SDK não vaza pro cliente
  — só vai pro logger server-side. Resposta pública é `{error: code}`.
- **Cleanup de ZIPs personalizados**: `marketplace:cleanup-zips --days=7`
  agendado às 03:00 todo dia. Sem isso, `storage/marketplace/personalized/`
  cresce indefinidamente (cada download Composer cria 1 ZIP único).
- **Magic-link de ticket assinado**: URL de download de asset pool é
  HMAC-SHA256 sobre `token|expires` com TTL curto (default 6 min). Trocar
  o secret (`marketplace.ticket_signing_secret`) invalida TODOS os links
  em circulação — kill switch. Asset cancelado/reembolsado tem o token
  zerado (link existente vira 404).
- **OrderObserver atomic claim**: assets pool são reservados no exato
  momento que `payment_status` vira `paid`, em qualquer fluxo. Sem
  janela de "estoque fantasma" entre compra e visualização. Pool zerado
  entre Stripe paid e webhook → refund automático + notificação.

Reportar vulnerabilidades: **ramon@ramonguilherme.com.br** (privadamente).

---

## CI/CD & automações

Workflows de **qualidade e segurança** (status no topo do README):

- **CI** — lint PHP 8.2/8.3/8.4 + composer validate + prettier check + webpack build
  em cada push/PR.
- **CodeQL** — análise estática JS/TS com query set `security-extended`, semanal.
- **Security Scan** — varredura adicional de dependências e configurações.
- **Release Workflow** — detecta bump de versão em `composer.json` no `main`,
  publica release no GitHub, posta no fórum.

Workflows **de automação operacional** (sem badge de status — rodam silenciosamente):

[![PR Labeler](https://github.com/ram0ng1/marketplace/actions/workflows/pr-labeler.yml/badge.svg)](https://github.com/ram0ng1/marketplace/actions/workflows/pr-labeler.yml)
[![Sync Branches](https://github.com/ram0ng1/marketplace/actions/workflows/sync-branches.yml/badge.svg)](https://github.com/ram0ng1/marketplace/actions/workflows/sync-branches.yml)
[![Cleanup Releases](https://github.com/ram0ng1/marketplace/actions/workflows/cleanup-releases.yml/badge.svg)](https://github.com/ram0ng1/marketplace/actions/workflows/cleanup-releases.yml)
[![Publish to Flarum](https://github.com/ram0ng1/marketplace/actions/workflows/publish-to-flarum.yml/badge.svg)](https://github.com/ram0ng1/marketplace/actions/workflows/publish-to-flarum.yml)

- **PR Labeler** — aplica label automaticamente baseado no prefixo da branch
  (`feat/*`, `fix/*`, `deps/*`, …). Drives the changelog grouping.
- **Sync Branches** — quando `main` avança, mescla em todas as branches ativas
  (exceto `copilot/*`); pula em conflito.
- **Cleanup Releases** — mantém apenas as últimas 5 releases (dispatch manual).
- **Publish to Flarum** — posta release notes na thread configurada do fórum
  (`FLARUM_DISCUSSION_ID`).

Segredos necessários (Settings → Secrets and variables → Actions):

| Nome | Tipo | Usado por |
|---|---|---|
| `GITHUB_TOKEN` | (auto) | todos |
| `FLARUM_API_KEY` | Secret | `release-management`, `publish-to-flarum` |
| `FLARUM_DISCUSSION_ID` | Variable | `release-management`, `publish-to-flarum` |

---

## Estrutura de diretórios

```
src/
  Api/Controller/                 endpoints públicos (forum)
  Api/Controller/Admin/           endpoints admin
  Api/Resource/                   JSON:API resources
  Console/                        comandos artisan-like
  Frontend/                       OG meta + content injection
  Service/                        StripeCheckout, CouponService,
                                  MarketplaceMailer, PackageRegistry, etc.
  *.php                           Eloquent models
js/src/forum/                     Mithril SPA do fórum
js/src/admin/                     painel admin (tabs)
js/src/common/                    utils compartilhados (api, cartStore)
less/forum/                       CSS por página
less/admin/                       CSS do painel
locale/                           pt-BR.yml + en.yml
migrations/                       Eloquent migrations
extend.php                        manifesto Flarum
```

---

