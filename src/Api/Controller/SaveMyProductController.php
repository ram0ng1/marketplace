<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\Book\BookLinker;
use Ramon\Marketplace\Service\PriceDropNotifier;
use Ramon\Marketplace\Service\SellerGate;
use Ramon\Marketplace\Support\PackageName;

/**
 * Cria (POST) ou edita (PATCH /{id}) um produto do próprio vendedor. O vendedor
 * escolhe o tipo entre `physical`, `digital` e `service` (allowlist server-side
 * §7); `seller_id`/`visibility`/`billing_cycle` continuam server-controlled.
 * Campos por tipo: físico aceita frete/estoque; digital recebe o arquivo via
 * upload separado. Usa create/update por array (sem property-assign).
 */
class SaveMyProductController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected SellerGate $gate,
        protected BookLinker $bookLinker,
        protected PriceDropNotifier $priceDrops,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        if (! (bool) $this->settings->get('marketplace.sellers_enabled', false)) {
            return new JsonResponse(['error' => 'sellers_disabled'], 403);
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return new JsonResponse(['error' => 'no_store'], 422);
        }

        $body = (array) $request->getParsedBody();
        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        $editing = $productId > 0;

        $existing = null;
        if ($editing) {
            $existing = Product::query()->find($productId);
            if ($existing === null) {
                throw new RouteNotFoundException();
            }
            if (! $this->gate->ownsProduct($actor, $existing)) {
                throw new PermissionDeniedException();
            }
        } elseif (! $this->gate->canSell($actor)) {
            throw new PermissionDeniedException();
        }

        $attrs = [];

        $hasName = array_key_exists('name', $body);
        $name = $hasName ? trim((string) $body['name']) : '';
        if ($hasName) {
            if ($name === '') {
                return new JsonResponse(['error' => 'name_required'], 422);
            }
            $attrs['name'] = mb_substr($name, 0, 200);
        } elseif (! $editing) {
            return new JsonResponse(['error' => 'name_required'], 422);
        }

        if (array_key_exists('price', $body)) {
            $attrs['price'] = max(0.0, (float) $body['price']);
        }
        if (array_key_exists('description', $body)) {
            $attrs['description'] = trim((string) $body['description']) ?: null;
        }
        if (array_key_exists('active', $body)) {
            $attrs['active'] = filter_var($body['active'], FILTER_VALIDATE_BOOLEAN);
        }

        // Tipo: allowlist server-side. O vendedor não cria course/book/bundle
        // (verticais admin) — só os 3 tipos base.
        $allowedTypes = ['physical', 'digital', 'service'];
        if (array_key_exists('type', $body)) {
            $type = (string) $body['type'];
            if (! in_array($type, $allowedTypes, true)) {
                return new JsonResponse(['error' => 'invalid_type'], 422);
            }
            $attrs['type'] = $type;
        }

        // Frete/estoque só fazem sentido em produto físico; nos outros tipos
        // zeramos para não arrastar lixo de uma troca de tipo.
        $effectiveType = $attrs['type'] ?? ($existing->type ?? 'digital');
        if ($effectiveType === 'physical') {
            if (array_key_exists('shipping_cost', $body)) {
                $attrs['shipping_cost'] = max(0.0, (float) $body['shipping_cost']);
            }
            if (array_key_exists('stock', $body)) {
                $attrs['stock'] = max(0, (int) $body['stock']);
            }
        } elseif (array_key_exists('type', $body)) {
            $attrs['shipping_cost'] = 0;
            $attrs['stock'] = 0;
        }

        // Categoria: o vendedor escolhe entre as existentes (curadas pelo admin).
        if (array_key_exists('category_id', $body)) {
            $categoryId = (int) $body['category_id'];
            if ($categoryId > 0 && Category::query()->whereKey($categoryId)->exists()) {
                $attrs['category_id'] = $categoryId;
            }
        }

        // Composer (pacote): só em produto digital E quando a feature está
        // habilitada. Gate na API espelha o gate da UI — se desligado, o campo é
        // ignorado mesmo que enviado. O pipeline do composer (PackageRegistry)
        // já serve por propriedade do comprador, agnóstico ao vendedor.
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');
        if ($effectiveType === 'digital') {
            if ($composerEnabled && array_key_exists('package_name', $body)) {
                // Vendedor é ator não confiável e o valor termina dentro de um
                // `composer require` que o comprador copia para o terminal:
                // exige a forma oficial `vendor/nome` em vez de só filtrar
                // caracteres (§ClickFix). Vazio limpa o campo.
                if (empty($body['package_name'])) {
                    $attrs['package_name'] = null;
                } else {
                    $pkg = PackageName::normalize($body['package_name']);
                    if ($pkg === null) {
                        return new JsonResponse(['error' => 'invalid_package_name'], 422);
                    }
                    $attrs['package_name'] = $pkg;
                }
            }
            // Vínculo com GitHub (importa releases como versões). Aceito quando o
            // composer está ligado E a app OAuth do GitHub está configurada; a
            // conexão real do vendedor é exigida no momento do import.
            $githubAvailable = (string) $this->settings->get('marketplace.github_oauth_client_id', '') !== ''
                && (string) $this->settings->get('marketplace.github_oauth_client_secret', '') !== '';
            if ($composerEnabled && $githubAvailable && array_key_exists('github_repo', $body)) {
                $repo = preg_replace('/[^A-Za-z0-9._\-\/]/', '', trim((string) $body['github_repo'])) ?? '';
                $attrs['github_repo'] = $repo !== '' ? mb_substr($repo, 0, 140) : null;
            }
        } elseif (array_key_exists('type', $body)) {
            // Trocou para um tipo não-digital: composer/github não se aplicam.
            $attrs['package_name'] = null;
            $attrs['github_repo'] = null;
        }

        // Livro: produto digital ligado a um Book (Product.book_id). O front
        // manda type=digital + book={autores,formato,idioma}; aqui criamos/
        // atualizamos o Book e gravamos o vínculo. Valida o SHAPE antes (§64):
        // ignora se não for array não-vazio.
        if ($effectiveType === 'digital' && isset($body['book']) && is_array($body['book']) && $body['book'] !== []) {
            $bookTitle = $name !== '' ? $name : (string) ($existing->name ?? 'Livro');
            $attrs['book_id'] = $this->bookLinker->sync(
                $existing->book_id ?? null,
                $bookTitle,
                $body['book'],
            );
        } elseif (array_key_exists('type', $body) && $effectiveType !== 'digital') {
            // Trocou de livro para um tipo não-digital: desfaz o vínculo para o
            // produto não continuar listado no estande /livros.
            $attrs['book_id'] = null;
        }

        // Slug na criação ou quando o nome muda.
        if (! $editing || $hasName) {
            $base = $name !== '' ? $name : (string) ($existing->name ?? 'produto');
            $slug = Str::slug($base) ?: 'produto';
            if (Product::query()->where('slug', $slug)->where('id', '!=', $productId)->exists()) {
                $slug .= '-'.substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $attrs['slug'] = $slug;
        }

        if ($editing) {
            $oldPrice = (float) $existing->price;
            $existing->update($attrs);

            if (array_key_exists('price', $attrs)) {
                $this->priceDrops->notifyIfDropped($productId, $oldPrice, (float) $attrs['price']);
            }

            return new JsonResponse(['data' => ['id' => $productId]]);
        }

        $categoryId = (int) (Category::query()->min('id') ?? 0);
        if ($categoryId <= 0) {
            return new JsonResponse(['error' => 'category_required'], 422);
        }

        $attrs += [
            'seller_id'     => (int) $seller->id,
            'category_id'   => $categoryId,
            'type'          => 'digital',
            'visibility'    => 'public',
            'billing_cycle' => 'one_time',
        ];
        $attrs['active'] = $attrs['active'] ?? true;

        // `slug` tem índice UNIQUE (migração create). O check em §slug acima é
        // read-then-write: sob criação concorrente com o mesmo nome, duas
        // requisições podem ver o slug livre e ambas inserir, e a perdedora
        // tomaria 500. Captura a violação de unicidade e re-tenta com um sufixo
        // aleatório fresco (mesmo caminho do check otimista).
        $slugBase = (string) ($attrs['slug'] ?? Str::slug($name) ?: 'produto');
        for ($attempt = 1; ; $attempt++) {
            try {
                $product = Product::query()->create($attrs);
                break;
            } catch (QueryException $e) {
                if ($attempt > 3 || ! str_contains(strtolower($e->getMessage()), 'slug')) {
                    throw $e;
                }
                $attrs['slug'] = $slugBase.'-'.substr(bin2hex(random_bytes(3)), 0, 6);
            }
        }

        return new JsonResponse(['data' => ['id' => (int) $product->id]], 201);
    }
}
