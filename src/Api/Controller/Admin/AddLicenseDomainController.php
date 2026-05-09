<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\LicenseDomain;

/**
 * POST /marketplace/admin/licenses/{key}/domains
 * body: { domain: "site.com" }
 *
 * Whitelist manual feita pelo admin. Origem 'admin' = não conta pro
 * limite (admin pode adicionar quantos quiser pra dev/staging do cliente).
 */
class AddLicenseDomainController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $key    = (string) ($request->getQueryParams()['key'] ?? '');
        $body   = (array) $request->getParsedBody();
        $domain = strtolower(trim((string) ($body['domain'] ?? '')));

        if ($key === '' || $domain === '') {
            return new JsonResponse(['error' => 'missing_field'], 422);
        }
        if (! preg_match('/^[a-z0-9.\-:]{3,255}$/i', $domain)) {
            return new JsonResponse(['error' => 'invalid_domain'], 422);
        }

        $existing = LicenseDomain::where('license_key', $key)
            ->where('domain', $domain)
            ->first();

        if ($existing) {
            // Se estava bloqueado, admin "re-adicionar" desbloqueia.
            if ($existing->blocked) {
                $existing->blocked = false;
                $existing->source  = 'admin';
                $existing->save();
            }
            return new JsonResponse(['data' => ['id' => $existing->id, 'reactivated' => true]]);
        }

        $now = Carbon::now();
        $domainRecord = LicenseDomain::create([
            'license_key'   => $key,
            'domain'        => $domain,
            'source'        => 'admin',
            'blocked'       => false,
            'first_seen_at' => $now,
            'last_seen_at'  => $now,
            'check_count'   => 0,
        ]);

        return new JsonResponse(['data' => ['id' => $domainRecord->id, 'created' => true]], 201);
    }
}
