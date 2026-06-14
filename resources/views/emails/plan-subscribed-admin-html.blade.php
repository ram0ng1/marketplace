<x-mail::html.notification>
    <x-slot:body>
        {{ $translator->trans('ramon-marketplace.email.plan_subscribed_admin.body', [
            'subscriber' => $blueprint->subscriberName,
            'plan' => $blueprint->planName,
        ]) }}
    </x-slot:body>
</x-mail::html.notification>
