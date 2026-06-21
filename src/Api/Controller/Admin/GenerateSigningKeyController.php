<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\LicenseSigner;

/**
 * Gera um segredo aleatório de 32 bytes para o admin colar em config.php
 * sob `marketplace_key`. O valor volta UMA ÚNICA VEZ no corpo da resposta e
 * não é persistido em lugar nenhum do lado do servidor — é justamente isso
 * que o mantém fora da tabela `settings`.
 *
 * Gerar um valor novo quando já existe `marketplace_key` é uma ROTAÇÃO: ao
 * colar um segredo diferente, o par Ed25519 cifrado sob a chave antiga deixa
 * de ser decifrável e o LicenseSigner gera um par novo — invalidando a chave
 * pública já distribuída aos clientes. O front-end confirma isso antes; aqui
 * só devolvemos `rotation` para alimentar o aviso.
 */
class GenerateSigningKeyController extends AbstractAdminController
{
    public function __construct(
        protected LicenseSigner $signer,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $actor    = RequestUtil::getActor($request);
        $rotation = $this->signer->status()['key_present'];

        $key = base64_encode(random_bytes(32));

        $this->logger->warning('[marketplace] signing envelope key generated for config.php', [
            'actor_id'       => (int) $actor->id,
            'actor_username' => (string) $actor->username,
            'rotation'       => $rotation,
        ]);

        return (new JsonResponse(['data' => [
            'key'        => $key,
            'config_key' => LicenseSigner::CONFIG_KEY,
            'rotation'   => $rotation,
        ]]))
            ->withHeader('Cache-Control', 'no-store, max-age=0, must-revalidate, private')
            ->withHeader('Pragma', 'no-cache')
            ->withHeader('Expires', '0');
    }
}
