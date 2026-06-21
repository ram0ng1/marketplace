<?php

namespace Ramon\Marketplace\Service\Checkout;

/**
 * Exceção tipada pro fluxo de checkout — carrega o payload JSON e o status
 * HTTP que o controller deve devolver. Centraliza a decisão "falhou aqui,
 * retorne ESTE 422/500" em vez de espalhar `new JsonResponse(...)` pelos
 * services.
 *
 * Convenção: `payload` sempre contém pelo menos `error: <slug>`; status
 * default é 422 (input do cliente inválido).
 */
class CheckoutValidationException extends \RuntimeException
{
    public function __construct(
        protected array $payload,
        protected int $status = 422,
    ) {
        parent::__construct((string) ($payload['error'] ?? 'checkout_validation'));
    }

    public function payload(): array
    {
        return $this->payload;
    }

    public function status(): int
    {
        return $this->status;
    }

    public static function badRequest(string $error, array $extra = []): self
    {
        return new self(array_merge(['error' => $error], $extra), 422);
    }

    public static function serverError(string $error, array $extra = []): self
    {
        return new self(array_merge(['error' => $error], $extra), 500);
    }
}
