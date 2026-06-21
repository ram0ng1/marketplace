<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\LicenseTelemetry;
use Ramon\Marketplace\Service\LicenseDomainGuard;

/**
 * GET /marketplace/admin/licenses/{key}
 *
 * Detalhe de uma licença: lista de domínios autorizados (auto + admin),
 * histórico de telemetria das últimas 24h, indicador de vazamento.
 */
class ShowLicenseController extends AbstractAdminController
{
    public function __construct(protected LicenseDomainGuard $guard) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $key = (string) ($request->getQueryParams()['key'] ?? '');
        if ($key === '') {
            return new JsonResponse(['error' => 'missing_key'], 422);
        }

        $domains = LicenseDomain::where('license_key', $key)
            ->orderByDesc('last_seen_at')
            ->get()
            ->map(fn ($d) => [
                'id'             => $d->id,
                'domain'         => $d->domain,
                'source'         => $d->source,
                'blocked'        => (bool) $d->blocked,
                'first_ip'       => $d->first_ip,
                'last_ip'        => $d->last_ip,
                'first_seen_at'  => $d->first_seen_at?->toIso8601String(),
                'last_seen_at'   => $d->last_seen_at?->toIso8601String(),
                'check_count'    => (int) $d->check_count,
            ]);

        $hint = LicenseTelemetry::hint($key);
        $cutoff = Carbon::now()->subHours(48);
        $telemetry = LicenseTelemetry::where('license_key_hint', $hint)
            ->where('recorded_at', '>=', $cutoff)
            ->orderByDesc('recorded_at')
            ->limit(200)
            ->get()
            ->map(fn ($t) => [
                'id'             => $t->id,
                'domain'         => $t->domain,
                'ip'             => $t->ip,
                'user_agent'     => $t->user_agent,
                'php_version'    => $t->php_version,
                'flarum_version' => $t->flarum_version,
                'package'        => $t->package,
                'result'         => $t->result,
                'recorded_at'    => $t->recorded_at?->toIso8601String(),
            ]);

        return new JsonResponse([
            'data' => [
                'license_key'   => $key,
                'license_hint'  => substr($key, 0, 12) . '…',
                'domains'       => $domains,
                'telemetry'     => $telemetry,
                'is_suspicious' => $this->guard->detectsLeak($key),
                'config'        => [
                    'max_domains'       => $this->guard->maxDomainsPerLicense(),
                    'suspicious_window' => $this->guard->suspiciousWindowHours(),
                ],
            ],
        ]);
    }
}
