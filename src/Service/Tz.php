<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;

/**
 * Resolve o timezone admin-configurável (setting `marketplace.timezone`).
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider};
 * injete via construtor onde precisar.
 */
class Tz
{
    public const DEFAULT_ZONE = 'America/Sao_Paulo';

    /** Cache do timezone resolvido por instância (lifecycle do container). */
    private ?string $resolved = null;

    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {
    }

    /**
     * Timezone admin-configurável (setting `marketplace.timezone`) ou fallback
     * para o default. Inválido ou ausente → DEFAULT_ZONE.
     */
    public function zone(): string
    {
        if ($this->resolved !== null) {
            return $this->resolved;
        }

        try {
            $value = trim((string) $this->settings->get('marketplace.timezone', ''));
            if ($value !== '' && in_array($value, \DateTimeZone::listIdentifiers(), true)) {
                return $this->resolved = $value;
            }
        } catch (\Throwable) {
        }

        return $this->resolved = self::DEFAULT_ZONE;
    }

    public function now(): Carbon
    {
        return Carbon::now($this->zone());
    }

    public function iso(?Carbon $dt): ?string
    {
        return $dt?->copy()?->setTimezone($this->zone())?->toIso8601String();
    }

    /**
     * Limpa o cache local. Chame após `settings.set('marketplace.timezone', ...)`
     * para que a próxima leitura pegue o novo valor.
     */
    public function reset(): void
    {
        $this->resolved = null;
    }
}
