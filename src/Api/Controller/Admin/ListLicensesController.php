<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseDomainGuard;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

class ListLicensesController extends AbstractAdminController
{
    /** Status permitidos no filtro — allowlist anti-§10. */
    protected const ALLOWED_STATUS = [
        'active', 'trialing', 'past_due', 'cancelled', 'revoked', 'not_paid',
    ];

    public function __construct(
        protected LicenseDomainGuard $guard,
        protected Tz $tz,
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
        $like   = $this->buildLike($search);

        $subQ  = $this->buildSubscriptionQuery($like, $statusFilter);
        $itemQ = $this->buildOrderItemQuery($like, $statusFilter);

        $subTotal  = (clone $subQ)->count();
        $itemTotal = (clone $itemQ)->count();
        $total     = $subTotal + $itemTotal;

        [$subRows, $itemRows] = $this->paginate($subQ, $itemQ, $subTotal, $offset, $limit);

        $rows = array_merge(
            $subRows->map(fn ($s) => $this->mapSubscription($s))->all(),
            $itemRows->map(fn ($it) => $this->mapOrderItem($it))->all(),
        );

        $this->enrichWithDomainCounts($rows);

        if ($onlySuspicious) {
            $rows = array_values(array_filter($rows, fn ($r) => ! empty($r['is_suspicious'])));
        }

        return new JsonResponse([
            'data'   => $rows,
            'meta'   => ['total' => $total, 'limit' => $limit, 'offset' => $offset],
            'config' => [
                'max_domains'       => $this->guard->maxDomainsPerLicense(),
                'suspicious_window' => $this->guard->suspiciousWindowHours(),
            ],
        ]);
    }

    /**
     * Escapa `%` e `_` do termo da busca pra evitar wildcard injection
     * em `LIKE` (CLAUDE.md §10). Retorna null quando o search é vazio.
     */
    protected function buildLike(string $search): ?string
    {
        if ($search === '') return null;
        $needle = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
        return '%' . $needle . '%';
    }

    protected function buildSubscriptionQuery(?string $like, string $statusFilter): Builder
    {
        $q = Subscription::with('user', 'product')->whereNotNull('license_key');
        if ($like) {
            $q->where(function ($w) use ($like) {
                $w->where('license_key', 'like', $like)
                  ->orWhere('license_domain', 'like', $like)
                  ->orWhereHas('user', fn ($u) => $u->where('username', 'like', $like)->orWhere('email', 'like', $like))
                  ->orWhereHas('product', fn ($p) => $p->where('package_name', 'like', $like)->orWhere('name', 'like', $like));
            });
        }
        if ($statusFilter === 'revoked') {
            $q->whereNotNull('license_revoked_at');
        } elseif ($statusFilter !== '') {
            $q->where('status', $statusFilter)->whereNull('license_revoked_at');
        }
        return $q;
    }

    protected function buildOrderItemQuery(?string $like, string $statusFilter): Builder
    {
        $q = OrderItem::with('order.user', 'product')->whereNotNull('license_key');
        if ($like) {
            $q->where(function ($w) use ($like) {
                $w->where('license_key', 'like', $like)
                  ->orWhere('license_domain', 'like', $like)
                  ->orWhereHas('order', fn ($o) => $o->where('email', 'like', $like)->orWhere('full_name', 'like', $like)
                      ->orWhereHas('user', fn ($u) => $u->where('username', 'like', $like)->orWhere('email', 'like', $like)))
                  ->orWhereHas('product', fn ($p) => $p->where('package_name', 'like', $like)->orWhere('name', 'like', $like));
            });
        }
        if ($statusFilter === 'revoked') {
            $q->whereNotNull('license_revoked_at');
        } elseif ($statusFilter === 'active') {
            $q->whereNull('license_revoked_at')
              ->whereHas('order', fn ($o) => $o->where('payment_status', 'paid'));
        } elseif ($statusFilter === 'not_paid') {
            $q->whereHas('order', fn ($o) => $o->where('payment_status', '!=', 'paid'));
        }
        return $q;
    }

    /**
     * Faz paginação atravessando as duas tabelas (subs + one-time items)
     * como se fossem uma lista única ordenada por id desc. O offset pula
     * primeiro pelas subscriptions; o restante vem dos order_items.
     *
     * @return array{0: \Illuminate\Support\Collection, 1: \Illuminate\Support\Collection}
     */
    protected function paginate(Builder $subQ, Builder $itemQ, int $subTotal, int $offset, int $limit): array
    {
        $subRows = $offset < $subTotal
            ? (clone $subQ)->orderByDesc('id')->offset($offset)->limit($limit)->get()
            : collect();
        $remaining = $limit - $subRows->count();
        $itemOffset = max(0, $offset - $subTotal);
        $itemRows = $remaining > 0
            ? (clone $itemQ)->orderByDesc('id')->offset($itemOffset)->limit($remaining)->get()
            : collect();
        return [$subRows, $itemRows];
    }

    protected function mapSubscription(Subscription $s): array
    {
        $active = $s->license_revoked_at === null
            && in_array($s->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true);
        return [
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
            'last_checked_at'    => $this->tz->iso($s->last_checked_at),
            'license_revoked_at' => $this->tz->iso($s->license_revoked_at),
            'stripe_status'      => $s->status,
            'active'             => $active,
            'display_status'     => $s->license_revoked_at ? 'revoked' : $s->status,
            'current_period_end' => $this->tz->iso($s->current_period_end),
            'manual'             => $s->stripe_subscription_id === null,
        ];
    }

    protected function mapOrderItem(OrderItem $it): array
    {
        $paid = $it->order?->payment_status === 'paid';
        $active = $it->license_revoked_at === null && $paid;
        $displayStatus = $it->license_revoked_at ? 'revoked' : ($paid ? 'active' : 'not_paid');
        return [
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
            'last_checked_at'    => $this->tz->iso($it->last_checked_at),
            'license_revoked_at' => $this->tz->iso($it->license_revoked_at),
            'order_ref'          => $it->order?->reference,
            'active'             => $active,
            'display_status'     => $displayStatus,
        ];
    }

    /**
     * Anexa contadores de domínios (ativos + bloqueados) e flag
     * `is_suspicious` por license_key. Aggregate em UMA query
     * `GROUP BY license_key` — evita N+1 mesmo com lista grande.
     */
    protected function enrichWithDomainCounts(array &$rows): void
    {
        $keys = array_values(array_filter(array_column($rows, 'license_key')));
        if (! $keys) {
            foreach ($rows as &$row) {
                $row['domains_count']   = 0;
                $row['domains_blocked'] = 0;
                $row['is_suspicious']   = false;
            }
            return;
        }

        // `recent_count` dobra o detectsLeak() na mesma query agrupada: conta
        // domínios surgidos dentro da janela suspeita por license_key, evitando
        // um COUNT por linha (até 200 queries numa página admin). Mesma regra do
        // guard (recent > maxDomainsPerLicense), aqui aplicada do map keyado.
        $cutoff = Carbon::now()->subHours($this->guard->suspiciousWindowHours())->toDateTimeString();
        $maxDomains = $this->guard->maxDomainsPerLicense();

        $counts = LicenseDomain::whereIn('license_key', $keys)
            ->selectRaw('license_key, '
                . 'SUM(CASE WHEN blocked IS FALSE OR blocked IS NULL THEN 1 ELSE 0 END) AS active_count, '
                . 'SUM(CASE WHEN blocked IS TRUE THEN 1 ELSE 0 END) AS blocked_count, '
                . 'SUM(CASE WHEN first_seen_at >= ? THEN 1 ELSE 0 END) AS recent_count', [$cutoff])
            ->groupBy('license_key')
            ->get()
            ->keyBy('license_key');

        foreach ($rows as &$row) {
            $key = $row['license_key'] ?? '';
            $countRow = $counts->get($key);
            $row['domains_count']   = $countRow ? (int) $countRow->active_count  : 0;
            $row['domains_blocked'] = $countRow ? (int) $countRow->blocked_count : 0;
            $row['is_suspicious']   = $countRow ? ((int) $countRow->recent_count > $maxDomains) : false;
        }
    }
}
