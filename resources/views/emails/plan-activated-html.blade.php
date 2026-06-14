<x-mail::html.notification>
    <x-slot:body>
        @php($customBody = $blueprint->getCustomEmailBody())
        @if ($customBody !== null)
            {{ $customBody }}
        @else
            {{ $translator->trans('ramon-marketplace.email.plan_activated.body', [
                'username' => $username,
                'plan' => $blueprint->planName,
            ]) }}
        @endif
    </x-slot:body>
</x-mail::html.notification>
