<?php

namespace Ramon\Marketplace\Service\Product;

/**
 * Entrada inválida do vendedor ao criar/editar um produto. O `code` é o
 * identificador estável devolvido em `{"error": "..."}` (422) pelo controller;
 * o frontend traduz por chave.
 */
class InvalidSellerProductException extends \RuntimeException
{
    public function __construct(protected string $errorCode)
    {
        parent::__construct($errorCode);
    }

    public function errorCode(): string
    {
        return $this->errorCode;
    }
}
