<x-mail::html.notification>
    <x-slot:body>
        {{ $translator->trans('ramon-marketplace.email.price_drop.body', [
            'username' => $username,
            'product' => $blueprint->productName,
            'old_price' => number_format($blueprint->oldPrice, 2, ',', '.'),
            'new_price' => number_format($blueprint->newPrice, 2, ',', '.'),
        ]) }}
    </x-slot:body>
</x-mail::html.notification>
