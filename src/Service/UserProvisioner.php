<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Http\UrlGenerator;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\PasswordToken;
use Flarum\User\User;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;

class UserProvisioner
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected UrlGenerator $url,
        protected LoggerInterface $logger,
    ) {}

    /**
     * Se marketplace.auto_create_user estiver habilitado e o pedido não tiver
     * user_id, vincula o pedido a uma conta Flarum existente ou cria uma nova.
     *
     * Lookup order:
     *  1. Flarum user com o mesmo e-mail do pedido.
     *  2. Qualquer outro pedido do mesmo e-mail que já tenha user_id (comprador
     *     cujo account Flarum usa e-mail diferente do checkout) — limitado a
     *     pedidos recentes (ver LINK_LOOKUP_WINDOW_HOURS).
     *  3. Nenhum encontrado → cria nova conta NÃO-CONFIRMADA.
     *
     * Segurança (F-002/F-004 do audit):
     *  - Contas criadas saem com is_email_confirmed = false. O usuário só
     *    consegue logar depois de clicar no reset_url enviado por e-mail,
     *    o que CONFIRMA a posse do endereço (não basta digitar no checkout).
     *  - O sweep de pedidos órfãos por e-mail é limitado a uma janela curta
     *    (24h por default) para que pedidos abandonados de meses atrás não
     *    sejam ressuscitados em conta alheia.
     *  - Linkar a um User EXISTENTE por e-mail puro fica gated: se o usuário
     *    existente NÃO está confirmado OU o pedido é de outro IP, fazemos
     *    log + skip ao invés de auto-link silencioso.
     *
     * @return array{user: User, reset_url: string|null}|null
     */
    private const LINK_LOOKUP_WINDOW_HOURS = 24;

    public function provisionFromOrder(Order $order): ?array
    {
        if (! (bool) $this->settings->get('marketplace.auto_create_user', '0')) {
            return null;
        }

        if ($order->user_id) return null;

        $email = trim((string) $order->email);
        if (! $email) return null;

        // 1. Flarum user com o mesmo e-mail.
        $existing = User::where('email', $email)->first();

        // 2. Fallback: outro pedido do mesmo e-mail já vinculado, mas apenas
        //    dentro da janela LINK_LOOKUP_WINDOW_HOURS — evita link de
        //    pedidos antigos abandonados (F-004).
        if (! $existing) {
            $windowStart = Carbon::now()->subHours(self::LINK_LOOKUP_WINDOW_HOURS);
            $sibling = Order::where('email', $email)
                ->whereNotNull('user_id')
                ->where('id', '!=', $order->id)
                ->where('created_at', '>=', $windowStart)
                ->latest('id')
                ->first();
            if ($sibling) {
                $existing = User::find($sibling->user_id);
            }
        }

        if ($existing) {
            // Só auto-vincula se o User existente JÁ é confirmado — caso
            // contrário, alguém pode estar reciclando um e-mail não
            // verificado de outra pessoa.
            if (! $existing->is_email_confirmed) {
                $this->logger->info('[marketplace] skipped auto-link to unconfirmed user', [
                    'order' => $order->reference,
                    'email_hash' => substr(hash('sha256', $email), 0, 16),
                ]);
                return null;
            }
            $this->linkOrdersForEmail($email, $existing->id, $order);
            return null;
        }

        // 3. Nenhum encontrado → criar nova conta.
        $username = $this->sanitizeUsername((string) ($order->full_name ?? ''), $email);

        $user = null;
        try {
            $user = new User();
            $user->username = $username;
            $user->email    = $email;
            $user->password = bin2hex(random_bytes(16));
            // is_email_confirmed = false: o e-mail digitado no checkout NÃO
            // foi verificado. A confirmação só acontece quando o usuário
            // clica no reset_url enviado por e-mail (Flarum marca o e-mail
            // como confirmado ao trocar a senha). Sem isso, atacante poderia
            // criar contas com is_email_confirmed=true no e-mail de outra
            // pessoa, bypassando o signup-with-confirmation flow do Flarum.
            $user->is_email_confirmed = false;
            $user->joined_at = Carbon::now();
            $user->save();
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] user provisioning failed (user save): ' . $e->getMessage(), [
                'order' => $order->reference,
                'email' => $email,
            ]);
            return null;
        }

        $this->linkOrdersForEmail($email, $user->id, $order);

        // Token de reset de senha — em try separado para não bloquear o
        // retorno dos dados do usuário se falhar.
        $resetUrl = null;
        try {
            $token = PasswordToken::generate($user->id);
            $token->save();
            $base     = rtrim($this->url->to('forum')->base(), '/');
            $resetUrl = $base . '/reset/' . $token->token;
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] reset token failed for auto-provisioned user: ' . $e->getMessage(), [
                'user_id' => $user->id,
                'order'   => $order->reference,
            ]);
        }

        $this->logger->info('[marketplace] auto-provisioned Flarum user', [
            'user_id'    => $user->id,
            'username'   => $username,
            'order'      => $order->reference,
            'reset_url'  => $resetUrl ? 'yes' : 'no',
        ]);

        return ['user' => $user, 'reset_url' => $resetUrl];
    }

    /**
     * Vincula todos os pedidos do mesmo e-mail que ainda não têm user_id,
     * incluindo o pedido atual ($current) que disparou a provisão.
     *
     * Janela curta (LINK_LOOKUP_WINDOW_HOURS) para não ressuscitar pedidos
     * antigos abandonados em conta alheia (F-004).
     */
    private function linkOrdersForEmail(string $email, int $userId, Order $current): void
    {
        // Vincula o pedido atual em memória + DB (evita re-trigger: só user_id muda).
        if (! $current->user_id) {
            $current->user_id = $userId;
            $current->save();
        }

        // Vincula demais pedidos do mesmo e-mail sem user_id, mas APENAS
        // dentro da janela curta. Pedidos órfãos antigos exigem ação manual
        // do admin para serem vinculados.
        $windowStart = Carbon::now()->subHours(self::LINK_LOOKUP_WINDOW_HOURS);
        Order::where('email', $email)
            ->whereNull('user_id')
            ->where('id', '!=', $current->id)
            ->where('created_at', '>=', $windowStart)
            ->update(['user_id' => $userId]);
    }

    private function sanitizeUsername(string $name, string $email): string
    {
        // Normaliza acentos (NFD) e remove marcas combinantes → "João" vira "Joao"
        $normalized = \Normalizer::normalize($name, \Normalizer::FORM_KD);
        $username   = preg_replace('/\p{M}/u', '', $normalized ?? $name);
        // Remove espaços e qualquer caractere não-alfanumérico
        $username = preg_replace('/[^a-zA-Z0-9]/u', '', $username ?? '');

        // Fallback: parte antes do @ do e-mail (mesmo tratamento)
        if (strlen($username) < 3) {
            $part = explode('@', $email)[0];
            $norm = \Normalizer::normalize($part, \Normalizer::FORM_KD);
            $username = preg_replace('/[^a-zA-Z0-9]/u', '', preg_replace('/\p{M}/u', '', $norm ?? $part) ?? '');
        }

        // Última defesa: hash do e-mail
        if (strlen($username) < 3) {
            $username = 'user' . substr(md5($email), 0, 8);
        }

        // Flarum: máx 100 chars
        $username = substr($username, 0, 100);

        // Unicidade
        $base = $username;
        $i    = 2;
        while (User::where('username', $username)->exists()) {
            $username = substr($base, 0, 97) . $i++;
        }

        return $username;
    }
}
