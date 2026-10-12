<p align="center">
  <img src="icon.svg" width="80" height="80" alt="Marketplace">
</p>

<h1 align="center">Marketplace</h1>

<p align="center">
  <a href="https://github.com/ram0ng1/marketplace/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ram0ng1/marketplace/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/ram0ng1/marketplace/actions/workflows/security.yml"><img alt="Security" src="https://github.com/ram0ng1/marketplace/actions/workflows/security.yml/badge.svg"></a>
  <img alt="Flarum" src="https://img.shields.io/badge/flarum-2.x-e7672e?style=flat-square">
  <a href="LICENSE.md"><img alt="License" src="https://img.shields.io/badge/license-proprietária-lightgrey?style=flat-square"></a>
</p>

<p align="center">Loja completa dentro do Flarum 2: produtos, assinaturas, licenças e checkout Stripe.</p>

> **Software privado e proprietário.** Esta extensão não é open source. Uso restrito ao titular da licença e a clientes autorizados por escrito por Ramon Guilherme. Veja [LICENSE.md](LICENSE.md).

O Marketplace transforma o forum em uma loja de verdade. Vende produto digital, físico e serviço, com carrinho, cupom, bundle, avaliação, reembolso e um painel admin completo. Assinaturas recorrentes e pacotes Composer licenciados saem do mesmo balcão, com download seguro e revogação de licença em tempo quase real.

A cobrança passa pelo Stripe, do checkout ao webhook. O resto é Flarum nativo: permissões, notificações, agendador e API JSON.

## Requisitos

Flarum 2.x, PHP 8.1 ou maior, MySQL 5.7 ou MariaDB 10.3 em diante, extensão GD e o cron do sistema chamando `php flarum schedule:run` a cada minuto.

## Instalação

O pacote não está no Packagist. A instalação usa o repositório privado:

```bash
composer config repositories.marketplace vcs git@github.com:ram0ng1/marketplace.git
composer require ramon/marketplace:^1.0
php flarum migrate
php flarum cache:clear
php flarum extension:enable ramon-marketplace
```

Depois configure loja, chaves do Stripe e webhook em Admin, na aba Marketplace. O endpoint do webhook é `/api/marketplace/stripe/webhook`.

## Chave de envelope (`marketplace_key`)

O marketplace cifra material sensível em repouso (par de assinatura de licença, ids de conta Stripe Connect) com uma chave de envelope derivada de `marketplace_key` — um segredo de alta entropia guardado em `config.php`, fora do banco (nunca na tabela `settings`, que ficaria exposta a SQL injection e à UI de admin).

Na primeira vez que precisa cifrar e `marketplace_key` está ausente, a extensão gera um segredo aleatório de 32 bytes e o grava em `config.php` automaticamente (escrita única, serializada por `flock` + `rename` atômico; aborta sem corromper se `config.php` tiver valores não serializáveis ou for somente-leitura). Nenhuma ação do operador é necessária no caso comum.

**Isto não é a sua chave de licença nem o token do Composer.** A licença já vem embutida no pacote que o Composer baixa, e o token vive só no `auth.json`; nenhum dos dois vai em `config.php` e nenhum precisa de base64. Na instalação comum, não adicione nada: pule esta seção.

Só para ambientes onde `config.php` não deve ser modificado em runtime (filesystem somente-leitura, infra como código), defina a chave à mão e desligue o auto-provisionamento. Primeiro gere o valor:

```sh
php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"
```

Depois cole a saída desse comando (não o texto de exemplo abaixo) em `config.php`:

```php
// config.php
'marketplace_key' => 'COLE-AQUI-A-SAIDA-DO-COMANDO-ACIMA',
'marketplace_key_autoprovision' => false,
```

O valor é um segredo: qualquer texto de exemplo copiado desta página é público e deixa o material cifrado sem proteção. Com `marketplace_key_autoprovision => false` (ou `config.php` somente-leitura) e `marketplace_key` ausente, a extensão cai num modo legado de chave fraca (derivada da URL pública) e registra um aviso. Nesse modo ela não gera o par de assinatura de licenças: as respostas de `/license/check` saem sem assinatura e o upload de produtos licenciados falha com `signing_key_unavailable` até você definir `marketplace_key`. Uma instalação que já tinha o par gerado sob a chave fraca continua funcionando, mas deve definir `marketplace_key` assim mesmo; o par é recifrado sob a chave forte no primeiro uso.

## Documentação

A referência completa vive em [docs/referencia.md](docs/referencia.md): funcionalidades em detalhe, cron e agendamento, modelo de dados, comandos console, modelo de segurança, CI e estrutura de diretórios.

## Licença

Proprietária. Os termos estão em [LICENSE.md](LICENSE.md).
