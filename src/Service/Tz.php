<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;

class Tz
{
    public const DEFAULT_ZONE = 'America/Sao_Paulo';

    /**
     * Cache do timezone resolvido. Settings repository é resolvido apenas na
     * primeira chamada por request; setores de teste podem injetar via
     * {@see self::override()}.
     */
    private static ?string $resolved = null;

    /**
     * Timezone admin-configurável (setting `marketplace.timezone`) ou fallback
     * para o default. Inválido ou ausente → DEFAULT_ZONE.
     */
    public static function zone(): string
    {
        if (self::$resolved !== null) {
            return self::$resolved;
        }

        try {
            $settings = resolve(SettingsRepositoryInterface::class);
            $value = trim((string) $settings->get('marketplace.timezone', ''));
            if ($value !== '' && in_array($value, \DateTimeZone::listIdentifiers(), true)) {
                return self::$resolved = $value;
            }
        } catch (\Throwable) {
        }

        return self::$resolved = self::DEFAULT_ZONE;
    }

    public static function now(): Carbon
    {
        return Carbon::now(self::zone());
    }

    public static function iso(?Carbon $dt): ?string
    {
        return $dt?->copy()?->setTimezone(self::zone())?->toIso8601String();
    }

    /**
     * Limpa o cache. Chame após `settings.set('marketplace.timezone', ...)`
     * para que a próxima leitura pegue o novo valor.
     */
    public static function reset(): void
    {
        self::$resolved = null;
    }
}
