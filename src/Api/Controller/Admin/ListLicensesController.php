<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseDomainGuard;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

/**
 * Lista todas as licenças emitidas (subscriptions + one-time orders) que têm
 * license_key setada. Cada uma mostra user, produto, lista de domínios
 * autorizados (Camada 5: até N), última verificação, status e flag de
 * vazamento detectado.
 *
 * Paginação SQL + batch eager-load (CLAUDE.md §38.1/§38.2/§38.5). Antes
 * carregava o universo inteiro de licenças + 2 queries por linha
 * (withDomains + detectsLeak). Após N licenses → 2N+2 queries e load
 * de tudo em memória. Agora: paginate(limit,offset) + 1 query agregada
 * pra contagem de domains + cache de leak detection.
 */
class ListLicensesController extends AbstractAdminController
{
    /** Status permitidos no filtro — allowlist anti-§10. */
    protected const ALLOWED_STATUS = [
        'active', 'trialing', 'past_due', 'cancelled', 'revoked', 'not_paid',
    ];

    public function __construct(
        protected LicenseDomainGuard $guard,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $search = trim((string) ($q['search'] ?? ''));
        $statusFilter = (string) ($q['status'] ?? '');
        if ($statusFilter !== '' && ! in_array($statusFilter, self::ALLOWED_STATUS, true)) {
            $statusFilter = '';
        }
        $onlySuspicious = ! empty($q['only_suspicious']);
        $limit  = max(1, min(200, (int) ($q['limit']  ?? 50)));
        $offset = max(0, (int) ($q['offset'] ?? 0));

        // Pré-filtra em SQL antes de materializar — search vai pra LIKE
        // em colunas indexáveis, escape de wildcards aplicado.
        $like = null;
        if ($search !== '') {
            $needle = str_replace(['\\','%','_'], ['\\\\','\\%','\\_'], $search);
            $like = '%' . $needle . '%';
        }

        // Subscriptions.
        $subQ = Subscription::with('user', 'product')->whereNotNull('license_key');
        if ($like) {
            $subQ->where(function ($w) use ($like) {
                $w->where('license_key', 'like', $like)
                  ->orWhere('license_domain', 'like', $like)
                  ->orWhereHas('user', fn ($u) =>
                      $u->where('username', 'like', $like)->orWhere('email', 'like', $like))
                  ->orWhereHas('product', fn ($p) =>
                      $p->where('package_name', 'like', $like)->orWhere('name', 'like', $like));
            });
        }
        if ($statusFilter === 'revoked') {
            $subQ->whereNotNull('license_revoked_at');
        } elseif ($statusFilter !== '') {
            $subQ->where('status', $statusFilter)->whereNull('license_revoked_at');
        }

        // OrderItems.
        $itemQ = OrderItem::with('order.user', 'product')->whereNotNull('license_key');
        if ($like) {
            $itemQ->where(function ($w) use ($like) {
                $w->where('license_key', 'like', $like)
                  ->orWhere('license_domain', 'like', $like)
                  ->orWhereHas('order', fn ($o) =>
                      $o->where('email', 'like', $like)->orWhere('full_name', 'like', $like)
                        ->orWhereHas('user', fn ($u) =>
                            $u->where('username', 'like', $like)->orWhere('email', 'like', $like)))
                  ->orWhereHas('product', fn ($p) =>
                      $p->where('package_name', 'like', $like)->orWhere('name', 'like', $like));
            });
        }
        if ($statusFilter === 'revoked') {
            $itemQ->whereNotNull('license_revoked_at');
        } elseif ($statusFilter === 'active') {
            $itemQ->whereNull('license_revoked_at')
                  ->whereHas('order', fn ($o) => $o->where('payment_status', 'paid'));
        } elseif ($statusFilter === 'not_paid') {
            $itemQ->whereHas('order', fn ($o) => $o->where('payment_status', '!=', 'paid'));
        }

        $subTotal  = (clone $subQ)->count();
        $itemTotal = (clone $itemQ)->count();
        $total     = $subTotal + $itemTotal;

        // Paginação cross-source: pega offset/limit de cada lado proporcionalmente.
        // Estratégia simples: subs primeiro, depois items.
        $subRowsRaw  = $offset < $subTotal
            ? (clone $subQ)->orderByDesc('id')->offset($offset)->limit($limit)->get()
            : collect();
        $remainingLimit = $limit - $subRowsRaw->count();
        $itemOffset     = max(0, $offset - $subTotal);
        $itemRowsRaw    = $remainingLimit > 0
            ? (clone $itemQ)->orderByDesc('id')->offset($itemOffset)->limit($remainingLimit)->get()
            : collect();

        $rows = [];
        foreach ($subRowsRaw as $s) {
            $active = $s->license_revoked_at === null
                && in_array($s->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true);
            $displayStatus = $s->license_revoked_at
                ? 'revoked'
                : ($active ? $s->status : $s->status);

            $rows[] = [
                'scope'              => 'subscription',
                'id'                 => $s->id,
                'user_id'            => $s->user_id,
                'username'           => $s->user?->username,
                'email'              => $s->user?->email,
                'product_id'         => $s->product_id,
                'product_name'       => $s->product?->name,
                'package_name'       => $s->product?->package_name,
                'license_key'        => $s->license_key,
                'license_domain'     => $s->license_domain,
                'last_checked_at'    => Tz::iso($s->last_checked_at),
                'license_revoked_at' => Tz::iso($s->license_revoked_at),
                'stripe_status'      => $s->status,
                'active'             => $active,
                'display_status'     => $displayStatus,
                'current_period_end' => Tz::iso($s->current_period_end),
                'manual'             => $s->stripe_subscription_id === null,
            ];
        }
        foreach ($itemRowsRaw as $it) {
            $paid = $it->order?->payment_status === 'paid';
            $active = $it->license_revoked_at === null && $paid;
            $displayStatus = $it->license_revoked_at
                ? 'revoked'
                : ($paid ? 'active' : 'not_paid');

            $rows[] = [
                'scope'              => 'one_time',
                'id'                 => $it->id,
                'user_id'            => $it->order?->user_id,
                'username'           => $it->order?->user?->username ?? $it->order?->full_name,
                'email'              => $it->order?->email,
                'product_id'         => $it->product_id,
                'product_name'       => $it->product_name,
                'package_name'       => $it->product?->package_name,
                'license_key'        => $it->license_key,
                'license_domain'     => $it->license_domain,
                'last_checked_at'    => Tz::iso($it->last_checked_at),
                'license_revoked_at' => Tz::iso($it->license_revoked_at),
                'order_ref'          => $it->order?->reference,
                'active'             => $active,
                'display_status'     => $displayStatus,
            ];
        }

        // Batch domain count — uma query agregada pra TODAS as license_keys
        // da página de uma vez. Antes era N queries.
        $keys = array_filter(array_column($rows, 'license_key'));
        $counts = $keys
            ? LicenseDomain::whereIn('license_key', $keys)
                ->selectRaw('license_key, '
                    . 'SUM(CASE WHEN blocked = 0 OR blocked IS NULL THEN 1 ELSE 0 END) AS active_count, '
                    . 'SUM(CASE WHEN blocked = 1 THEN 1 ELSE 0 END) AS blocked_count')
                ->groupBy('license_key')
                ->get()
                ->keyBy('license_key')
            : collect();

        foreach ($rows as &$row) {
            $key = $row['license_key'] ?? '';
            $countRow = $counts->get($key);
            $row['domains_count']   = $countRow ? (int) $countRow->active_count  : 0;
            $row['domains_blocked'] = $countRow ? (int) $countRow->blocked_count : 0;
            // detectsLeak ainda é per-key — mantém método. Em escala maior,
            // mover pra coluna denormalized `is_suspicious` no model.
            $row['is_suspicious']   = $key !== '' && $this->guard->detectsLeak($key);
        }
        unset($row);

        if ($onlySuspicious) {
            $rows = array_values(array_filter($rows, fn ($r) => ! empty($r['is_suspicious'])));
        }

        return new JsonResponse([
            'data'   => $rows,
            'meta'   => [
                'total'  => $total,
                'limit'  => $limit,
                'offset' => $offset,
            ],
            'config' => [
                'max_domains'       => $this->guard->maxDomainsPerLicense(),
                'suspicious_window' => $this->guard->suspiciousWindowHours(),
            ],
        ]);
    }
}
