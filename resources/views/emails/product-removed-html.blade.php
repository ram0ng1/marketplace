<x-mail::html.notification>
    <x-slot:body>
        {{ $translator->trans('ramon-marketplace.email.product_removed.body', [
            'username' => $username,
            'product' => $blueprint->productName,
        ]) }}
    </x-slot:body>
</x-mail::html.notification>
