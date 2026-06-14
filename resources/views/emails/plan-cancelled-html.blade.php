<x-mail::html.notification>
    <x-slot:body>
        {{ $translator->trans('ramon-marketplace.email.plan_cancelled.body', [
            'username' => $username,
            'plan' => $blueprint->planName,
        ]) }}
    </x-slot:body>
</x-mail::html.notification>
