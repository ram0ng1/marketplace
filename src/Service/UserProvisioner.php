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
     *     cujo account Flarum usa e-mail diferente do checkout).
     *  3. Nenhum encontrado → cria nova conta.
     *
     * Após vincular/criar, também vincula todos os outros pedidos do mesmo
     * e-mail que ainda estão sem user_id.
     *
     * @return array{user: User, reset_url: string|null}|null
     */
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

        // 2. Fallback: outro pedido do mesmo e-mail já vinculado.
        if (! $existing) {
            $sibling = Order::where('email', $email)
                ->whereNotNull('user_id')
                ->where('id', '!=', $order->id)
                ->latest('id')
                ->first();
            if ($sibling) {
                $existing = User::find($sibling->user_id);
            }
        }

        if ($existing) {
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
            $user->is_email_confirmed = true;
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
     */
    private function linkOrdersForEmail(string $email, int $userId, Order $current): void
    {
        // Vincula o pedido atual em memória + DB (evita re-trigger: só user_id muda).
        if (! $current->user_id) {
            $current->user_id = $userId;
            $current->save();
        }

        // Vincula demais pedidos do mesmo e-mail sem user_id.
        Order::where('email', $email)
            ->whereNull('user_id')
            ->where('id', '!=', $current->id)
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
