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

## Documentação

A referência completa vive em [docs/referencia.md](docs/referencia.md): funcionalidades em detalhe, cron e agendamento, modelo de dados, comandos console, modelo de segurança, CI e estrutura de diretórios.

## Licença

Proprietária. Os termos estão em [LICENSE.md](LICENSE.md).
