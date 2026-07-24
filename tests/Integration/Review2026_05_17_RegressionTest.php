<?php

namespace Tests\Integration;

use Laminas\Diactoros\ServerRequest;
use Laminas\Diactoros\Stream;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Api\Controller\ComposerAuth;
use ReflectionMethod;

/**
 * Regressão dos seis findings revisados em 2026-05-17. Cada teste fixa um
 * contrato concreto do patch correspondente e falha imediatamente se alguma
 * iteração futura reintroduzir o bug — todos os asserts são estruturais para
 * rodarem sem booting do Flarum.
 *
 * F1 webhook async: StripeWebhookController despacha ProcessStripeEventJob
 * F2 ConnectionInterface ban: CartManager/EventProcessor não dependem do contrato
 * F3 DEV_DOMAIN_HINTS: ComposerAuth não trata string vazia como dev
 * F4 InboundSignature: verify() devolve `model` no array de retorno
 * F5 CheckLicenseController: consome `model` em vez de re-consultar Subscription/OrderItem
 * F6 ListProductsController: sem chave duplicada `type` no item serializado
 */
final class Review2026_05_17_RegressionTest extends TestCase
{
    /**
     * F1. StripeWebhookController despacha ProcessStripeEventJob em vez de
     * chamar EventProcessor::process inline. Flarum 2 não inclui
     * `illuminate/foundation`, então o trait `Dispatchable` não existe;
     * o controller injeta `Illuminate\Contracts\Bus\Dispatcher` e chama
     * `dispatch(new $job)` — mesmo padrão de
     * `flarum/core/src/Api/Controller/CreateTokenController.php`. O try/catch
     * em volta absorve falhas do processor para que o webhook nunca responda
     * 500 (Stripe retentaria infinitamente).
     *
     * Revisão 2026-05-19: trocado de `dispatchSync` para `dispatch` para que
     * `$tries=3`/`$timeout=120` do Job sejam respeitados pelo worker da fila
     * configurada (Redis/database/SQS); sob driver `sync` (default Flarum) o
     * comportamento prático permanece inline.
     */
    public function test_f1_webhook_controller_dispatches_async_job(): void
    {
        $controllerFile = file_get_contents(__DIR__ . '/../../src/Api/Controller/StripeWebhookController.php');
        $this->assertNotFalse($controllerFile, 'StripeWebhookController.php deve existir');

        $this->assertStringContainsString(
            'BusDispatcher $bus',
            $controllerFile,
            'Controller deve injetar Illuminate\Contracts\Bus\Dispatcher (padrão Flarum core)'
        );
        $this->assertStringContainsString(
            '$this->bus->dispatch(new ProcessStripeEventJob(',
            $controllerFile,
            'Controller deve usar dispatch() — não dispatchSync() — para honrar $tries/$timeout do Job em workers reais'
        );
        $this->assertStringNotContainsString(
            'dispatchSync(new ProcessStripeEventJob(',
            $controllerFile,
            'dispatchSync ignora a fila configurada e torna $tries inerte (regressão de 2026-05-19)'
        );
        $this->assertStringNotContainsString(
            'ProcessStripeEventJob::dispatchAfterResponse',
            $controllerFile,
            'dispatchAfterResponse não funciona em Flarum (terminating() do container é no-op)'
        );
        $this->assertStringNotContainsString(
            'ProcessStripeEventJob::dispatch(',
            $controllerFile,
            'Não usar facade estática; injeção do Bus deixa o teste isolável e evita o trait Dispatchable inexistente'
        );

        $jobFile = file_get_contents(__DIR__ . '/../../src/Job/ProcessStripeEventJob.php');
        $this->assertNotFalse($jobFile, 'Job de processamento deve existir');
        $this->assertStringContainsString(
            'implements ShouldQueue',
            $jobFile,
            'ProcessStripeEventJob deve implementar ShouldQueue'
        );
        $this->assertStringNotContainsString(
            'use Illuminate\\Foundation\\Bus\\Dispatchable;',
            $jobFile,
            'Trait Dispatchable não existe em Flarum (pacote illuminate/foundation ausente) — não pode aparecer no use statement'
        );
        $this->assertStringContainsString(
            'use Queueable, InteractsWithQueue, SerializesModels;',
            $jobFile,
            'Job deve usar os traits disponíveis (Queueable de illuminate/bus + traits de illuminate/queue)'
        );
    }

    /**
     * F2. Nem CartManager nem EventProcessor injetam ConnectionInterface no
     * construtor. A transação é aberta via `Model::query()->getConnection()
     * ->transaction(...)` — padrão Flarum core, evita o facade DB que não
     * tem root setado em todos os contextos de request.
     */
    public function test_f2_no_connectioninterface_in_constructors(): void
    {
        $cartFile = file_get_contents(__DIR__ . '/../../src/Service/CartManager.php');
        $this->assertNotFalse($cartFile);
        $this->assertStringNotContainsString(
            'ConnectionInterface',
            $cartFile,
            'CartManager não deve depender de ConnectionInterface'
        );
        $this->assertStringNotContainsString(
            'Illuminate\\Support\\Facades\\DB',
            $cartFile,
            'CartManager não deve usar o facade DB (root pode estar ausente). Use Model::query()->getConnection()->transaction()'
        );
        $this->assertStringContainsString(
            '->getConnection()->transaction(',
            $cartFile,
            'CartManager deve abrir transação via conexão do model — padrão Flarum core'
        );

        // Pós-refactor (2026-07-24): o fulfillment Stripe — com a transação —
        // migrou do EventProcessor (agora router fino) para o
        // CheckoutFulfillmentHandler. O ban de ConnectionInterface/DB facade vale
        // para os dois; a transação via conexão do model vive no handler.
        $eventFile = file_get_contents(__DIR__ . '/../../src/Service/Stripe/EventProcessor.php');
        $this->assertNotFalse($eventFile);
        $checkoutFile = file_get_contents(__DIR__ . '/../../src/Service/Stripe/Handler/CheckoutFulfillmentHandler.php');
        $this->assertNotFalse($checkoutFile);

        foreach (['EventProcessor' => $eventFile, 'CheckoutFulfillmentHandler' => $checkoutFile] as $label => $src) {
            $this->assertStringNotContainsString(
                'ConnectionInterface',
                (string) $src,
                "$label não deve depender de ConnectionInterface"
            );
            $this->assertStringNotContainsString(
                'Illuminate\\Support\\Facades\\DB',
                (string) $src,
                "$label não deve usar o facade DB"
            );
        }

        $this->assertStringContainsString(
            '->getConnection()->transaction(',
            (string) $checkoutFile,
            'CheckoutFulfillmentHandler deve abrir transação via conexão do model'
        );
    }

    /**
     * F3. DEV_DOMAIN_HINTS não pode conter string vazia. O fallback correto
     * para host ausente é o cabeçalho Host da própria requisição.
     */
    public function test_f3_dev_domain_hints_no_empty_string(): void
    {
        $this->assertNotContains(
            '',
            ComposerAuth::DEV_DOMAIN_HINTS,
            'String vazia em DEV_DOMAIN_HINTS torna o bind contornável omitindo o header'
        );

        $expected = ['localhost', '127.0.0.1', '::1', 'composer.local'];
        $this->assertSame(
            $expected,
            ComposerAuth::DEV_DOMAIN_HINTS,
            'Set de dev hints precisa ser explícito e finito'
        );
    }

    /**
     * F3 (parte 2). detectDomain() usa Host como fonte autoritativa.
     * X-MP-Domain só é consultado quando Host está genuinamente ausente.
     */
    public function test_f3_detect_domain_falls_back_to_host_header(): void
    {
        $method = new ReflectionMethod(ComposerAuth::class, 'detectDomain');
        $method->setAccessible(true);

        $request = new ServerRequest();
        $request = $request->withHeader('Host', 'forum.example.com');

        $domain = $method->invoke(null, $request);
        $this->assertSame('forum.example.com', $domain, 'Host normalizado em minúsculas');

        $requestNoHost = new ServerRequest();
        $requestNoHost = $requestNoHost->withHeader('X-MP-Domain', 'Custom.Example.COM');
        $custom = $method->invoke(null, $requestNoHost);
        $this->assertSame('custom.example.com', $custom, 'X-MP-Domain usado APENAS quando Host está vazio');

        $requestEmpty = new ServerRequest();
        $empty = $method->invoke(null, $requestEmpty);
        $this->assertSame('', $empty, 'Sem Host nem X-MP-Domain o método devolve string vazia');
    }

    /**
     * F1 (2026-05-19). X-MP-Domain client-supplied NUNCA pode override Host
     * server-validated. Sem essa propriedade, um atacante com token roubado
     * e conhecimento do bound_domain forja X-MP-Domain e passa o binding.
     */
    public function test_f1_2026_05_19_host_overrides_x_mp_domain(): void
    {
        $method = new ReflectionMethod(ComposerAuth::class, 'detectDomain');
        $method->setAccessible(true);

        $request = new ServerRequest();
        $request = $request
            ->withHeader('Host', 'real-marketplace.example')
            ->withHeader('X-MP-Domain', 'attacker-forged.example');

        $domain = $method->invoke(null, $request);
        $this->assertSame(
            'real-marketplace.example',
            $domain,
            'F1 regression: Host deve ter precedência absoluta sobre X-MP-Domain client-supplied'
        );
    }

    /**
     * F4. InboundSignature::verify() devolve a chave `model` na resposta.
     * Sem isso, o controller re-consulta Subscription/OrderItem por
     * license_key — duas queries por chamada em hot path.
     */
    public function test_f4_inbound_signature_returns_model_key(): void
    {
        $signatureFile = file_get_contents(__DIR__ . '/../../src/Service/License/InboundSignature.php');
        $this->assertNotFalse($signatureFile);

        $this->assertStringContainsString(
            "'model'",
            $signatureFile,
            'verify() deve devolver o modelo resolvido no array de retorno'
        );
        $this->assertStringContainsString(
            'resolveModel',
            $signatureFile,
            'Lookup centralizado em resolveModel() — DRY entre verify e callers'
        );
        $this->assertStringContainsString(
            'Subscription|OrderItem|null',
            $signatureFile,
            'Tipo de retorno do model deve estar declarado no docblock'
        );
    }

    /**
     * F5. CheckLicenseController consome `verification['model']` em vez de
     * re-consultar Subscription/OrderItem por license_key.
     */
    public function test_f5_check_license_controller_uses_resolved_model(): void
    {
        $controllerFile = file_get_contents(__DIR__ . '/../../src/Api/Controller/CheckLicenseController.php');
        $this->assertNotFalse($controllerFile);

        $this->assertStringContainsString(
            "\$verification['model']",
            $controllerFile,
            'Controller deve ler o modelo já resolvido pelo InboundSignature'
        );
        $this->assertMatchesRegularExpression(
            "/\\\$model\\s*instanceof\\s+Subscription/",
            $controllerFile,
            'Controller deve discriminar via instanceof, não via where(license_key)'
        );
        $this->assertStringNotContainsString(
            "Subscription::with(['user'",
            $controllerFile,
            'Controller não deve re-consultar Subscription com eager-load por license_key'
        );
    }

    /**
     * F6. ListProductsController não deve ter chave `type` duplicada no
     * payload — o item é serializado uma vez só.
     */
    public function test_f6_list_products_controller_has_no_duplicate_type_key(): void
    {
        // O item passou a ser serializado pelo ProductCardPresenter (fonte única
        // reusada pela loja e pela wishlist). O guard F6 acompanha o literal.
        $controllerFile = file_get_contents(__DIR__ . '/../../src/Service/Product/ProductCardPresenter.php');
        $this->assertNotFalse($controllerFile);

        $mapBlock = $this->extractMapItemBlock($controllerFile);
        $topLevelKeys = $this->topLevelKeys($mapBlock);
        $typeOccurrences = count(array_filter($topLevelKeys, fn ($k) => $k === 'type'));

        $this->assertSame(
            1,
            $typeOccurrences,
            'Bloco map() deve ter exatamente uma chave "type" no top-level — duplicação é o bug F6. '
                . 'Chaves observadas: ' . implode(', ', $topLevelKeys)
        );
    }

    /**
     * F7 (não solicitado, defesa em profundidade). Migrações renomeadas
     * em 2026_04_24 não devem mais colidir por timestamp.
     */
    public function test_f7_migration_timestamps_are_unique_on_2026_04_24(): void
    {
        $dir = __DIR__ . '/../../migrations';
        $this->assertDirectoryExists($dir);

        $expected = [
            '2026_04_24_000007_add_product_screenshots.php',
            '2026_04_24_000008_create_digital_versions.php',
            '2026_04_24_000010_nullable_digital_file.php',
            '2026_04_24_000011_widen_product_type.php',
        ];

        foreach ($expected as $file) {
            $this->assertFileExists(
                $dir . '/' . $file,
                "Migração $file deve existir com timestamp único"
            );
        }

        $files = glob($dir . '/2026_04_24_*.php') ?: [];
        $stamps = array_map(static function ($path) {
            return preg_replace('/(2026_04_24_\d{6}).*/', '$1', basename($path));
        }, $files);
        $this->assertSame(
            count($stamps),
            count(array_unique($stamps)),
            'Não pode haver dois arquivos compartilhando prefixo de timestamp em 2026_04_24'
        );
    }

    /**
     * Coleta as chaves de primeiro nível do array do map() — ignora as
     * chaves aninhadas em sub-arrays como `category` ou `meta`. Só conta
     * literais string seguidos de `=>` no depth 1 do array do item.
     *
     * @return list<string>
     */
    private function topLevelKeys(string $block): array
    {
        $depth = 0;
        $keys = [];
        $len = strlen($block);
        $i = 0;
        while ($i < $len) {
            $c = $block[$i];
            if ($c === '[') {
                $depth++;
                $i++;
                continue;
            }
            if ($c === ']') {
                $depth--;
                $i++;
                continue;
            }
            if ($depth === 1 && $c === "'") {
                $j = $i + 1;
                while ($j < $len && $block[$j] !== "'") {
                    $j++;
                }
                $candidate = substr($block, $i + 1, $j - $i - 1);
                $rest = ltrim(substr($block, $j + 1));
                if (str_starts_with($rest, '=>')) {
                    $keys[] = $candidate;
                }
                $i = $j + 1;
                continue;
            }
            $i++;
        }
        return $keys;
    }

    /**
     * Recorta o trecho de `->map(fn(Product $p) => [ ... ])` do controller
     * para avaliar somente o array do item, ignorando comentários e o resto
     * do arquivo. Caminha do `=> [` até o `]` pareado contando o depth.
     */
    private function extractMapItemBlock(string $source): string
    {
        // ProductCardPresenter::present() devolve o literal do item via `return [`.
        // Prioriza esse anchor (o presenter tem outros `->map(`/`=> [` internos que
        // enganariam a busca por map). Fallback para array_map()/->map() + `=> [`.
        $presentPos = strpos($source, 'function present(');
        if ($presentPos !== false) {
            $returnPos = strpos($source, 'return [', $presentPos);
            $this->assertNotFalse($returnPos, 'present() deve devolver um array literal');
            // Alinha o `[` a `$openBracket + 3` (mesma convenção do `=> [`).
            $openBracket = $returnPos + 4;
        } else {
            $start = strpos($source, 'array_map(');
            if ($start === false) {
                $start = strpos($source, '->map(');
            }
            $this->assertNotFalse($start, 'Fonte deve serializar o item via array_map()/->map()');
            $openBracket = strpos($source, '=> [', $start);
            $this->assertNotFalse($openBracket, 'A serialização deve mapear para um array literal');
        }

        $depth = 1;
        $cursor = $openBracket + 4;
        $len = strlen($source);
        while ($cursor < $len && $depth > 0) {
            $char = $source[$cursor];
            if ($char === '[') {
                $depth++;
            } elseif ($char === ']') {
                $depth--;
                if ($depth === 0) {
                    break;
                }
            }
            $cursor++;
        }
        return substr($source, $openBracket, $cursor - $openBracket + 1);
    }
}
