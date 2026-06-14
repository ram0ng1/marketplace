<x-mail::plain.notification>
<x-slot:body>
{!! $translator->trans('ramon-marketplace.email.plan_expiring.body', [
'username' => $username,
'plan' => $blueprint->planName,
'days' => $blueprint->days,
]) !!}
</x-slot:body>
</x-mail::plain.notification>
