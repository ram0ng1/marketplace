<x-mail::html.notification>
    <x-slot:body>
        {{ $translator->trans('ramon-marketplace.email.product_version.body', [
            'username' => $username,
            'product' => $blueprint->productName,
            'version' => $blueprint->version,
        ]) }}
    </x-slot:body>
</x-mail::html.notification>
