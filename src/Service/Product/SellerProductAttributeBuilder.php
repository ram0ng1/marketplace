<?php

namespace Ramon\Marketplace\Service\Product;

use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Support\Str;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Book\BookLinker;
use Ramon\Marketplace\Support\PackageName;

/**
 * Traduz o corpo enviado pelo vendedor (POST/PATCH /my/products) no array de
 * atributos gravável do Product. Concentra as regras por campo que antes
 * viviam no handler (§53): allowlist de tipo, frete/estoque só em físico,
 * categoria curada, gate do composer/GitHub, vínculo com Book e slug.
 * `seller_id`/`visibility`/`billing_cycle` seguem server-controlled no
 * controller. Entrada inválida lança {@see InvalidSellerProductException}.
 */
class SellerProductAttributeBuilder
{
    /** O vendedor não cria course/book/bundle (verticais do admin). */
    public const ALLOWED_TYPES = ['physical', 'digital', 'service'];

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected BookLinker $bookLinker,
    ) {}

    /**
     * @param array<string,mixed> $body
     * @param Product|null $existing Produto em edição; null na criação.
     *
     * @return array<string,mixed>
     *
     * @throws InvalidSellerProductException
     */
    public function build(array $body, ?Product $existing): array
    {
        $editing = $existing !== null;
        $attrs = $this->baseAttributes($body, $editing);

        $this->applyType($attrs, $body);

        $type = (string) ($attrs['type'] ?? ($existing->type ?? 'digital'));
        $typeChanged = array_key_exists('type', $body);

        $this->applyPhysicalFields($attrs, $body, $type, $typeChanged);
        $this->applyCategory($attrs, $body);
        $this->applyComposerFields($attrs, $body, $type, $typeChanged);
        $this->applyBook($attrs, $body, $existing, $type, $typeChanged);
        $this->applySlug($attrs, $existing);

        return $attrs;
    }

    /**
     * @param array<string,mixed> $body
     *
     * @return array<string,mixed>
     */
    protected function baseAttributes(array $body, bool $editing): array
    {
        $attrs = [];

        if (array_key_exists('name', $body)) {
            $name = trim((string) $body['name']);
            if ($name === '') {
                throw new InvalidSellerProductException('name_required');
            }
            $attrs['name'] = mb_substr($name, 0, 200);
        } elseif (! $editing) {
            throw new InvalidSellerProductException('name_required');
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

        return $attrs;
    }

    /**
     * @param array<string,mixed> $attrs
     * @param array<string,mixed> $body
     */
    protected function applyType(array &$attrs, array $body): void
    {
        if (! array_key_exists('type', $body)) {
            return;
        }
        $type = (string) $body['type'];
        if (! in_array($type, self::ALLOWED_TYPES, true)) {
            throw new InvalidSellerProductException('invalid_type');
        }
        $attrs['type'] = $type;
    }

    /**
     * Frete/estoque só fazem sentido em produto físico; ao trocar para outro
     * tipo zeramos para não arrastar lixo.
     *
     * @param array<string,mixed> $attrs
     * @param array<string,mixed> $body
     */
    protected function applyPhysicalFields(array &$attrs, array $body, string $type, bool $typeChanged): void
    {
        if ($type === 'physical') {
            if (array_key_exists('shipping_cost', $body)) {
                $attrs['shipping_cost'] = max(0.0, (float) $body['shipping_cost']);
            }
            if (array_key_exists('stock', $body)) {
                $attrs['stock'] = max(0, (int) $body['stock']);
            }
        } elseif ($typeChanged) {
            $attrs['shipping_cost'] = 0;
            $attrs['stock'] = 0;
        }
    }

    /**
     * O vendedor escolhe entre as categorias existentes (curadas pelo admin);
     * id desconhecido é ignorado silenciosamente.
     *
     * @param array<string,mixed> $attrs
     * @param array<string,mixed> $body
     */
    protected function applyCategory(array &$attrs, array $body): void
    {
        if (! array_key_exists('category_id', $body)) {
            return;
        }
        $categoryId = (int) $body['category_id'];
        if ($categoryId > 0 && Category::query()->whereKey($categoryId)->exists()) {
            $attrs['category_id'] = $categoryId;
        }
    }

    /**
     * Composer (pacote) e vínculo GitHub: só em produto digital E com a feature
     * ligada; o gate da API espelha o da UI. `package_name` é ator não confiável
     * que termina num `composer require` copiado pelo comprador, então exige a
     * forma oficial `vendor/nome` (§ClickFix). Vazio limpa o campo.
     *
     * @param array<string,mixed> $attrs
     * @param array<string,mixed> $body
     */
    protected function applyComposerFields(array &$attrs, array $body, string $type, bool $typeChanged): void
    {
        if ($type !== 'digital') {
            if ($typeChanged) {
                $attrs['package_name'] = null;
                $attrs['github_repo'] = null;
            }

            return;
        }

        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');
        if (! $composerEnabled) {
            return;
        }

        if (array_key_exists('package_name', $body)) {
            if (empty($body['package_name'])) {
                $attrs['package_name'] = null;
            } else {
                $pkg = PackageName::normalize($body['package_name']);
                if ($pkg === null) {
                    throw new InvalidSellerProductException('invalid_package_name');
                }
                $attrs['package_name'] = $pkg;
            }
        }

        if ($this->githubAvailable() && array_key_exists('github_repo', $body)) {
            $repo = preg_replace('/[^A-Za-z0-9._\-\/]/', '', trim((string) $body['github_repo'])) ?? '';
            $attrs['github_repo'] = $repo !== '' ? mb_substr($repo, 0, 140) : null;
        }
    }

    protected function githubAvailable(): bool
    {
        return (string) $this->settings->get('marketplace.github_oauth_client_id', '') !== ''
            && (string) $this->settings->get('marketplace.github_oauth_client_secret', '') !== '';
    }

    /**
     * Livro: produto digital ligado a um Book (Product.book_id). Valida o SHAPE
     * antes (§64): ignora se não for array não-vazio. Trocar para tipo
     * não-digital desfaz o vínculo para sair do estande /livros.
     *
     * @param array<string,mixed> $attrs
     * @param array<string,mixed> $body
     */
    protected function applyBook(array &$attrs, array $body, ?Product $existing, string $type, bool $typeChanged): void
    {
        $book = $body['book'] ?? null;
        if ($type === 'digital' && is_array($book) && $book !== []) {
            $title = (string) ($attrs['name'] ?? $existing->name ?? 'Livro');
            $attrs['book_id'] = $this->bookLinker->sync($existing?->book_id, $title, $book);
        } elseif ($typeChanged && $type !== 'digital') {
            $attrs['book_id'] = null;
        }
    }

    /**
     * Slug na criação ou quando o nome muda. O check é otimista (read-then-
     * write); a corrida real é tratada pelo controller ao capturar a violação
     * de unicidade.
     *
     * @param array<string,mixed> $attrs
     */
    protected function applySlug(array &$attrs, ?Product $existing): void
    {
        if ($existing !== null && ! isset($attrs['name'])) {
            return;
        }
        $base = (string) ($attrs['name'] ?? $existing->name ?? 'produto');
        $slug = Str::slug($base) ?: 'produto';
        if (Product::query()->where('slug', $slug)->where('id', '!=', (int) ($existing->id ?? 0))->exists()) {
            $slug .= '-'.substr(bin2hex(random_bytes(2)), 0, 4);
        }
        $attrs['slug'] = $slug;
    }
}
