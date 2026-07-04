<x-mail::plain.notification>
<x-slot:body>
{!! $translator->trans('ramon-marketplace.email.abandoned_cart.body', [
'username' => $username,
'count' => $blueprint->itemCount,
]) !!}
</x-slot:body>
</x-mail::plain.notification>
