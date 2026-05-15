<?php

namespace Ramon\Marketplace\Gdpr;

use Flarum\Gdpr\Data\Type;
use Ramon\Marketplace\DownloadLog;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\LicenseTelemetry;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\RefundRequest;
use Ramon\Marketplace\Subscription;

/**
 * GDPR data type for the marketplace.
 *
 * Lista cada coluna PII armazenada pela extensão. Necessária pra o "Exportar
 * meus dados" do flarum/gdpr ser completo (sem isso, o ZIP do usuário sai
 * sem orders, subscriptions, licenças, etc. — violação de GDPR right of access).
 *
 * Registrado em extend.php sob gate `class_exists(\Flarum\Gdpr\Extend\UserData)`
 * pra não quebrar se o admin desinstalar o pacote gdpr.
 *
 * Em PII flow (CLAUDE.md §38.11):
 *   - export(): retorna JSON com todas as orders/subs/licenças do user.
 *   - anonymize(): scrub colunas identificáveis das orders (mantém
 *     registro financeiro mas remove vínculo direto ao indivíduo).
 *   - delete(): scrub adicional de logs e tokens. Orders NÃO são deletadas
 *     porque são registros financeiros com retenção legal própria.
 */
class MarketplaceUserData extends Type
{
    public function export(): ?array
    {
        $userId = (int) $this->user->id;

        $orders = Order::where('user_id', $userId)
            ->with('items')
            ->orderBy('created_at')
            ->get()
            ->map(fn (Order $o) => [
                'id'                    => $o->id,
                'reference'             => $o->reference,
                'full_name'             => $o->full_name,
                'email'                 => $o->email,
                'phone'                 => $o->phone,
                'address1'              => $o->address1,
                'address2'              => $o->address2,
                'city'                  => $o->city,
                'postcode'              => $o->postcode,
                'country'               => $o->country,
                'notes'                 => $o->notes,
                'currency'              => $o->currency,
                'subtotal'              => $o->subtotal,
                'shipping_cost'         => $o->shipping_cost,
                'discount_total'        => $o->discount_total,
                'total'                 => $o->total,
                'coupon_code'           => $o->coupon_code,
                'payment_method'        => $o->payment_method,
                'payment_status'        => $o->payment_status,
                'status'                => $o->status,
                'stripe_session_id'     => $o->stripe_session_id,
                'stripe_payment_intent' => $o->stripe_payment_intent,
                'created_at'            => $o->created_at?->toIso8601String(),
                'paid_at'               => $o->paid_at?->toIso8601String(),
                'items'                 => $o->items->map(fn (OrderItem $i) => [
                    'product_name'   => $i->product_name,
                    'product_type'   => $i->product_type,
                    'quantity'       => $i->quantity,
                    'price'          => $i->price,
                    'license_key'    => $i->license_key,
                    'license_domain' => $i->license_domain,
                    'expires_at'     => $i->expires_at?->toIso8601String(),
                ])->values()->toArray(),
            ])
            ->values()
            ->toArray();

        $subscriptions = Subscription::where('user_id', $userId)
            ->orderBy('created_at')
            ->get()
            ->map(fn (Subscription $s) => [
                'id'                     => $s->id,
                'product_id'             => $s->product_id,
                'order_id'               => $s->order_id,
                'stripe_subscription_id' => $s->stripe_subscription_id,
                'stripe_customer_id'     => $s->stripe_customer_id,
                'status'                 => $s->status,
                'license_key'            => $s->license_key,
                'license_domain'         => $s->license_domain,
                'current_period_start'   => $s->current_period_start?->toIso8601String(),
                'current_period_end'     => $s->current_period_end?->toIso8601String(),
                'started_at'             => $s->started_at?->toIso8601String(),
                'ended_at'               => $s->ended_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        // License keys ativas do user — para puxar domains/telemetry vinculados.
        $licenseKeys = array_values(array_filter(array_merge(
            Subscription::where('user_id', $userId)->whereNotNull('license_key')->pluck('license_key')->all(),
            OrderItem::whereIn('order_id', Order::where('user_id', $userId)->pluck('id'))
                ->whereNotNull('license_key')->pluck('license_key')->all(),
        )));

        $domains = $licenseKeys
            ? LicenseDomain::whereIn('license_key', $licenseKeys)
                ->get()
                ->map(fn (LicenseDomain $d) => [
                    'license_key'    => $d->license_key,
                    'domain'         => $d->domain,
                    'source'         => $d->source,
                    'blocked'        => (bool) $d->blocked,
                    'first_ip'       => $d->first_ip,
                    'last_ip'        => $d->last_ip,
                    'first_seen_at'  => $d->first_seen_at?->toIso8601String(),
                    'last_seen_at'   => $d->last_seen_at?->toIso8601String(),
                ])->values()->toArray()
            : [];

        // Telemetry usa hash truncado — joinamos por hint computado das keys do user.
        $hints = array_map(fn (string $k) => LicenseTelemetry::hint($k), $licenseKeys);
        $telemetry = $hints
            ? LicenseTelemetry::whereIn('license_key_hint', $hints)
                ->orderBy('recorded_at', 'desc')
                ->limit(500)
                ->get()
                ->map(fn (LicenseTelemetry $t) => [
                    'domain'         => $t->domain,
                    'ip'             => $t->ip,
                    'user_agent'     => $t->user_agent,
                    'php_version'    => $t->php_version,
                    'flarum_version' => $t->flarum_version,
                    'package'        => $t->package,
                    'result'         => $t->result,
                    'recorded_at'    => $t->recorded_at?->toIso8601String(),
                ])->values()->toArray()
            : [];

        $downloads = DownloadLog::where('user_id', $userId)
            ->orderBy('downloaded_at', 'desc')
            ->limit(1000)
            ->get()
            ->map(fn (DownloadLog $d) => [
                'order_item_id'  => $d->order_item_id,
                'ip'             => $d->ip,
                'downloaded_at'  => $d->downloaded_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        $tokens = PackageToken::where('user_id', $userId)
            ->get()
            ->map(fn (PackageToken $t) => [
                'name'          => $t->name,
                'preview'       => $t->preview ?? null,
                'bound_domain'  => $t->bound_domain ?? null,
                'bound_ip'      => $t->bound_ip ?? null,
                'created_at'    => $t->created_at?->toIso8601String(),
                'last_used_at'  => $t->last_used_at?->toIso8601String(),
                'revoked_at'    => $t->revoked_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        $refundRequests = RefundRequest::where('user_id', $userId)
            ->orderBy('created_at')
            ->get()
            ->map(fn (RefundRequest $r) => [
                'id'              => $r->id,
                'order_id'        => $r->order_id,
                'status'          => $r->status,
                'reason'          => $r->reason ?? null,
                'admin_response'  => $r->admin_response,
                'refund_amount'   => $r->refund_amount,
                'created_at'      => $r->created_at?->toIso8601String(),
                'decided_at'      => $r->decided_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        $payload = [
            'orders'          => $orders,
            'subscriptions'   => $subscriptions,
            'license_domains' => $domains,
            'license_telemetry' => $telemetry,
            'downloads'       => $downloads,
            'tokens'          => $tokens,
            'refund_requests' => $refundRequests,
        ];

        return ['marketplace.json' => $this->encodeForExport($payload)];
    }

    /**
     * Anonimiza vinculação direta do usuário com dados marketplace, mantendo
     * registros financeiros (orders/subs) intactos para retenção legal.
     * Coloca placeholders determinísticos pra que o registro continue
     * existindo no extrato fiscal mas sem PII do indivíduo.
     */
    public function anonymize(): void
    {
        $userId = (int) $this->user->id;
        $tag = '[anonymized:'.$userId.']';

        Order::where('user_id', $userId)->update([
            'full_name' => $tag,
            'email'     => $tag,
            'phone'     => null,
            'address1'  => null,
            'address2'  => null,
            'city'      => null,
            'postcode'  => null,
            'country'   => null,
            'notes'     => null,
        ]);

        // Logs/telemetry — IP é PII direto (GDPR considera IP identificável).
        DownloadLog::where('user_id', $userId)->update(['ip' => null]);

        // Telemetry usa hash da key (não user_id direto); para fazer scrub
        // completo precisaríamos das keys do usuário primeiro.
        $licenseKeys = array_values(array_filter(array_merge(
            Subscription::where('user_id', $userId)->whereNotNull('license_key')->pluck('license_key')->all(),
            OrderItem::whereIn('order_id', Order::where('user_id', $userId)->pluck('id'))
                ->whereNotNull('license_key')->pluck('license_key')->all(),
        )));
        if ($licenseKeys) {
            $hints = array_map(fn (string $k) => LicenseTelemetry::hint($k), $licenseKeys);
            LicenseTelemetry::whereIn('license_key_hint', $hints)
                ->update(['ip' => null, 'user_agent' => null]);
            LicenseDomain::whereIn('license_key', $licenseKeys)
                ->update(['first_ip' => null, 'last_ip' => null]);
        }

        // Tokens: revogamos os ativos (acesso encerra) e zeramos bound_*.
        PackageToken::where('user_id', $userId)
            ->whereNull('revoked_at')
            ->update([
                'revoked_at'   => now(),
                'bound_domain' => null,
                'bound_ip'     => null,
            ]);
    }

    /**
     * Delete: igual a anonymize() — orders/subs nunca somem (retenção fiscal),
     * mas removemos PII residual ao máximo. DataProcessor do gdpr também
     * apaga o User row em si, o que desliga o vínculo via FK.
     */
    public function delete(): void
    {
        $this->anonymize();
    }

    /**
     * Campos PII desta type — usados pelo gdpr para redact serializações
     * de eventos / message broker payloads.
     */
    public static function piiFields(): array
    {
        return [
            'full_name', 'email', 'phone',
            'address1', 'address2', 'city', 'postcode', 'country', 'notes',
            'ip', 'first_ip', 'last_ip', 'user_agent',
            'license_domain', 'domain', 'bound_domain', 'bound_ip',
            'stripe_customer_id', 'stripe_payment_intent', 'stripe_session_id',
        ];
    }
}
