<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Paths;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\TextResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\Composer\ComposerDownloadGate;
use Ramon\Marketplace\Service\Composer\ComposerPackageResolver;
use Ramon\Marketplace\Service\Composer\ComposerPersonalizer;

class ComposerDownloadController implements RequestHandlerInterface
{
    public function __construct(
        protected LoggerInterface $logger,
        protected ComposerDownloadGate $gate,
        protected ComposerPackageResolver $resolver,
        protected ComposerPersonalizer $personalizer,
        protected ComposerAuth $auth,
        protected FilesystemFactory $filesystem,
        protected Paths $paths,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = $this->auth->resolveToken($request);
        if (! $token) {
            return new TextResponse('Unauthorized', 401, [
                'WWW-Authenticate' => 'Basic realm="Marketplace Composer"',
            ]);
        }

        $id = (int) ($request->getQueryParams()['orderItem'] ?? 0);
        $item = OrderItem::with('order', 'product.digital')->find($id);
        if (! $item) {
            $this->logger->warning('[marketplace] composer download: orderItem not found', [
                'order_item_id' => $id,
                'token_user_id' => $token->user_id,
            ]);
            return new TextResponse('OrderItem #'.$id.' not found', 404);
        }

        if ($denied = $this->gate->authorize($item, $token)) {
            return $denied;
        }

        $requestedVersion = (string) ($request->getQueryParams()['v'] ?? '');
        $filePath = $this->resolver->resolve($item, $requestedVersion);
        if ($filePath === null) {
            $this->logger->warning('[marketplace] composer download: file missing on disk', [
                'order_item_id'     => $item->id,
                'requested_version' => $requestedVersion,
                'product_id'        => $item->product_id,
                'storage_dir'       => $this->resolver->storageDir(),
            ]);
            return new TextResponse('File missing on server', 500);
        }

        $filePath = $this->personalizer->personalize($filePath, $item, $token);

        $disk = $this->filesystem->disk('marketplace-cache');
        $relative = $this->toCacheRelative($filePath);
        if (! $disk->exists($relative)) {
            return new TextResponse('File unreadable', 500);
        }
        $fh = $disk->readStream($relative);
        if (! is_resource($fh)) {
            return new TextResponse('File unreadable', 500);
        }

        $filename = basename($item->product->digital->original_filename ?: $filePath);
        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'package.zip';

        return new Response(new Stream($fh), 200, [
            'Content-Type'        => 'application/zip',
            'Content-Length'      => (string) $disk->size($relative),
            'Content-Disposition' => 'attachment; filename="' . $safe . '"',
            'Cache-Control'       => 'private, no-store',
        ]);
    }

    /**
     * Converte o path absoluto retornado pelo personalizer para o path
     * relativo ao root do disco `marketplace-cache` (`<storage>/marketplace`).
     */
    protected function toCacheRelative(string $absolutePath): string
    {
        $root = rtrim($this->paths->storage . '/marketplace', '/\\');
        $normalized = str_replace('\\', '/', $absolutePath);
        $normalizedRoot = str_replace('\\', '/', $root);

        if (str_starts_with($normalized, $normalizedRoot . '/')) {
            return ltrim(substr($normalized, strlen($normalizedRoot)), '/');
        }
        return basename($absolutePath);
    }
}
