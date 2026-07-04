<?php

namespace Ramon\Marketplace\Gdpr;

use Flarum\Gdpr\Data\Type;
use Ramon\Marketplace\ActivationValue;
use Ramon\Marketplace\CartItem;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\ConversationMessage;
use Ramon\Marketplace\DownloadLog;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\LicenseTelemetry;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\ProductReport;
use Ramon\Marketplace\RefundRequest;
use Ramon\Marketplace\Review;
use Ramon\Marketplace\Subscription;
use Ramon\Marketplace\Wishlist;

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
                'gift_applied'          => $o->gift_applied,
                'total'                 => $o->total,
                'coupon_code'           => $o->coupon_code,
                'gift_card_code'        => $o->gift_card_code,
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

        $reviews = Review::where('user_id', $userId)
            ->orderBy('created_at')
            ->get()
            ->map(fn (Review $r) => [
                'product_id' => $r->product_id,
                'rating'     => $r->rating,
                'comment'    => $r->comment,
                'approved'   => (bool) $r->approved,
                'created_at' => $r->created_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        $notifications = NotificationLog::where('user_id', $userId)
            ->orderByDesc('id')
            ->limit(1000)
            ->get()
            ->map(fn (NotificationLog $n) => [
                'type'         => $n->type,
                'subject'      => $n->subject,
                'email'        => $n->email,
                'status'       => $n->status,
                'related_type' => $n->related_type,
                'related_id'   => $n->related_id,
                'created_at'   => $n->created_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        $myOrderIds = Order::where('user_id', $userId)->pluck('id');
        $activations = $myOrderIds->isNotEmpty()
            ? OrderActivation::whereIn('order_id', $myOrderIds)
                ->get()
                ->map(fn (OrderActivation $a) => [
                    'order_id'    => $a->order_id,
                    'status'      => $a->status,
                    'activated_at'=> $a->activated_at?->toIso8601String(),
                ])->values()->toArray()
            : [];

        $activationValues = $myOrderIds->isNotEmpty()
            ? ActivationValue::whereIn('order_id', $myOrderIds)
                ->get()
                ->map(fn (ActivationValue $v) => [
                    'order_id'  => $v->order_id,
                    'field_id'  => $v->field_id,
                    'value'     => $v->value,
                    'created_at'=> $v->created_at?->toIso8601String(),
                ])->values()->toArray()
            : [];

        $cartItems = CartItem::where('user_id', $userId)
            ->get()
            ->map(fn (CartItem $c) => [
                'product_id'     => $c->product_id,
                'bundle_id'      => $c->bundle_id ?? null,
                'quantity'       => $c->quantity,
                'selected_cycle' => $c->selected_cycle ?? null,
                'created_at'     => $c->created_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        $grants = ProductGrant::where('user_id', $userId)
            ->get()
            ->map(fn (ProductGrant $g) => [
                'product_id' => $g->product_id,
                'source'     => $g->source ?? null,
                'note'       => $g->note ?? null,
                'created_at' => $g->created_at?->toIso8601String(),
                'expires_at' => $g->expires_at?->toIso8601String(),
            ])
            ->values()
            ->toArray();

        /** @var \Illuminate\Support\Collection<int, Wishlist> $wishlistRows */
        $wishlistRows = Wishlist::query()->where('user_id', $userId)->orderBy('id')->get();
        $wishlist = $wishlistRows->map(fn (Wishlist $w) => [
            'product_id' => (int) $w->product_id,
            'created_at' => $w->created_at?->toIso8601String(),
        ])->values()->toArray();

        /** @var \Illuminate\Support\Collection<int, Conversation> $convRows */
        $convRows = Conversation::query()->where('buyer_id', $userId)->orderBy('id')->get();
        $conversations = $convRows->map(fn (Conversation $c) => [
            'id'              => (int) $c->id,
            'seller_id'       => (int) $c->seller_id,
            'last_message_at' => $c->last_message_at?->toIso8601String(),
            'created_at'      => $c->created_at?->toIso8601String(),
        ])->values()->toArray();

        /** @var \Illuminate\Support\Collection<int, ConversationMessage> $msgRows */
        $msgRows = ConversationMessage::query()->where('sender_id', $userId)->orderBy('id')->limit(5000)->get();
        $messages = $msgRows->map(fn (ConversationMessage $m) => [
            'conversation_id' => (int) $m->conversation_id,
            'body'            => $m->body,
            'created_at'      => $m->created_at?->toIso8601String(),
        ])->values()->toArray();

        /** @var \Illuminate\Support\Collection<int, GiftCard> $giftRows */
        $giftRows = GiftCard::query()->where('purchaser_id', $userId)->orderBy('id')->get();
        $giftCards = $giftRows->map(fn (GiftCard $g) => [
            'code'            => $g->code,
            'initial_amount'  => (float) $g->initial_amount,
            'balance'         => (float) $g->balance,
            'status'          => $g->status,
            'recipient_email' => $g->recipient_email,
            'recipient_name'  => $g->recipient_name,
            'message'         => $g->message,
            'created_at'      => $g->created_at?->toIso8601String(),
        ])->values()->toArray();

        /** @var \Illuminate\Support\Collection<int, ProductReport> $reportRows */
        $reportRows = ProductReport::query()->where('reporter_id', $userId)->orderBy('id')->get();
        $reports = $reportRows->map(fn (ProductReport $r) => [
            'product_id' => (int) $r->product_id,
            'reason'     => $r->reason,
            'details'    => $r->details,
            'status'     => $r->status,
            'created_at' => $r->created_at?->toIso8601String(),
        ])->values()->toArray();

        $payload = [
            'orders'             => $orders,
            'subscriptions'      => $subscriptions,
            'license_domains'    => $domains,
            'license_telemetry'  => $telemetry,
            'downloads'          => $downloads,
            'tokens'             => $tokens,
            'refund_requests'    => $refundRequests,
            'reviews'            => $reviews,
            'notifications'      => $notifications,
            'order_activations'  => $activations,
            'activation_values'  => $activationValues,
            'cart_items'         => $cartItems,
            'product_grants'     => $grants,
            'wishlist'           => $wishlist,
            'conversations'      => $conversations,
            'messages'           => $messages,
            'gift_cards'         => $giftCards,
            'product_reports'    => $reports,
        ];

        return ['marketplace.json' => $this->encodeForExport($payload)];
    }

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

        DownloadLog::where('user_id', $userId)->update(['ip' => null]);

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

        PackageToken::where('user_id', $userId)
            ->whereNull('revoked_at')
            ->update([
                'revoked_at'   => now(),
                'bound_domain' => null,
                'bound_ip'     => null,
            ]);

        Review::where('user_id', $userId)->update(['comment' => null]);

        NotificationLog::where('user_id', $userId)->update([
            'email'   => $tag,
            'subject' => null,
            'body'    => null,
        ]);

        $myOrderIds = Order::where('user_id', $userId)->pluck('id');
        if ($myOrderIds->isNotEmpty()) {
            ActivationValue::whereIn('order_id', $myOrderIds)->update(['value' => null]);
        }

        ConversationMessage::query()->where('sender_id', $userId)->update(['body' => $tag, 'attachment_path' => null]);

        GiftCard::query()->where('purchaser_id', $userId)->update([
            'recipient_email' => null,
            'recipient_name'  => null,
            'message'         => null,
        ]);

        ProductReport::query()->where('reporter_id', $userId)->update(['details' => null]);

        CartItem::where('user_id', $userId)->delete();
        Wishlist::query()->where('user_id', $userId)->delete();
    }

    public function delete(): void
    {
        $this->anonymize();
    }

    /**
     * `delete()` executa exatamente o mesmo trabalho de `anonymize()` —
     * preservamos as linhas (integridade transacional do marketplace),
     * apenas removendo PII. Espelhamos a descrição para o admin não
     * achar que existe diferença de efeito entre os dois fluxos.
     */
    public static function deleteDescription(): string
    {
        return self::anonymizeDescription();
    }

    public static function piiFields(): array
    {
        return [
            'full_name', 'email', 'phone',
            'address1', 'address2', 'city', 'postcode', 'country', 'notes',
            'ip', 'first_ip', 'last_ip', 'user_agent',
            'license_domain', 'domain', 'bound_domain', 'bound_ip',
            'stripe_customer_id', 'stripe_payment_intent', 'stripe_session_id',
            'comment', 'subject', 'body',
            'value', 'instruction_image_path',
            'recipient_email', 'recipient_name', 'message', 'details',
        ];
    }
}
