<?php

namespace Ramon\Marketplace\Service;

/**
 * Lançada quando um segredo de terceiro (token OAuth do GitHub) precisaria ser
 * cifrado em repouso mas o host não expõe o AEAD do libsodium (§49). Preferimos
 * ABORTAR o fluxo a gravar o token `repo`-scoped em texto plano — um blob de
 * credencial viva no banco/backup é pior do que recusar a conexão.
 */
class SecureStorageUnavailableException extends \RuntimeException
{
    public function __construct(string $message = 'secure_storage_unavailable')
    {
        parent::__construct($message);
    }
}
