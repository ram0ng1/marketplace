<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\LicenseSigner;

/**
 * Sonda admin-only do estado da chave de envelope que protege o par Ed25519
 * de assinatura de licenças: libsodium AEAD disponível e `marketplace_key`
 * presente em config.php (modo forte) ou ausente (modo legado).
 */
class SigningKeyStatusController extends AbstractAdminController
{
    public function __construct(
        protected LicenseSigner $signer,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        return new JsonResponse(['data' => $this->signer->status()]);
    }
}
