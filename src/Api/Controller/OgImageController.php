<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Paths;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;

/**
 * GET /api/marketplace/products/{vendor}/{name}/og
 *
 * Gera imagem OpenGraph (1200×630) única pro marketplace.
 * Sem extensão `.png` na URL — alguns nginx interceptam URLs terminadas
 * em extensões de imagem como estático antes de chegar no PHP. Crawlers
 * OG seguem o Content-Type da resposta.
 * Estilo: fundo claro, título tingido, ícone 3D em quadrado colorido,
 * stats em mono, rodapé dark com package name + versão.
 *
 * Cache: 1h no disco em storage/marketplace/og/{hash}.png.
 */
class OgImageController implements RequestHandlerInterface
{
    public const W = 1200;
    public const H = 630;
    public const CACHE_TTL = 3600;

    // Paleta — tons "avocado" diferenciados do FoF (laranja/vermelho).
    // Cada produto pega um par determinístico.
    protected const PALETTE = [
        ['accent' => [78,  196, 106], 'tint' => [78,  196, 106, 22]],  // verde avocado
        ['accent' => [63,  136, 246], 'tint' => [63,  136, 246, 22]],  // azul
        ['accent' => [139, 92,  246], 'tint' => [139, 92,  246, 22]],  // roxo
        ['accent' => [231, 103, 46],  'tint' => [231, 103, 46,  22]],  // laranja queimado
        ['accent' => [234, 88,  12],  'tint' => [234, 88,  12,  22]],  // laranja
        ['accent' => [14,  165, 233], 'tint' => [14,  165, 233, 22]],  // cyan
        ['accent' => [236, 72,  153], 'tint' => [236, 72,  153, 22]],  // pink
        ['accent' => [16,  185, 129], 'tint' => [16,  185, 129, 22]],  // emerald
    ];

    protected const BG       = [251, 251, 252];  // off-white
    protected const INK      = [24,  27,  36];   // azul-preto escuro
    protected const INK_SOFT = [88,  94,  110];  // cinza azulado
    protected const INK_MUTE = [146, 152, 170];

    public function __construct(
        protected Paths $paths,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $q      = $request->getQueryParams();
        $vendor = trim((string) ($q['vendor'] ?? ''));
        $name   = trim((string) ($q['name']   ?? ''));

        if ($vendor === '' || $name === '') {
            return new JsonResponse(['error' => 'missing_params'], 400);
        }

        $package = $vendor . '/' . $name;
        $product = Product::with('category', 'digital')
            ->where('package_name', $package)
            ->where('active', true)
            ->first();

        if (! $product) {
            return new JsonResponse(['error' => 'not_found'], 404);
        }

        // Privado: 404 silencioso. OG é renderizada por crawlers públicos
        // (FB, Twitter, Slack…) — gerar/servir vazaria a existência do produto.
        if ($product->isPrivate()) {
            return new JsonResponse(['error' => 'not_found'], 404);
        }

        if (! function_exists('imagecreatetruecolor')) {
            return new JsonResponse(['error' => 'gd_not_installed'], 500);
        }

        $cacheDir  = $this->paths->storage . '/marketplace/og';
        @mkdir($cacheDir, 0775, true);

        // Hash inclui versão/updated_at + flags de visibilidade — sem
        // visibility, flip de `private`/`active` sem touch em updated_at
        // mantém OG cacheado servindo dados de produto que deveria ter
        // sumido (CLAUDE.md §24 cache poisoning). Image também é
        // cacheada pela CDN pública, então a key DEVE refletir tudo
        // que afeta o output.
        $stamp = $product->updated_at?->getTimestamp() ?? 0;
        $vis   = ($product->active ? '1' : '0') . '|' . ($product->visibility ?? 'public') . '|' . ($product->private ? '1' : '0');
        $key   = md5($package . '|' . $stamp . '|' . $vis);
        $cacheFile = $cacheDir . '/' . $key . '.png';

        if (is_file($cacheFile) && (time() - filemtime($cacheFile)) < self::CACHE_TTL) {
            return $this->serveFile($cacheFile);
        }

        $png = $this->render($product);
        @file_put_contents($cacheFile, $png);

        return $this->serveBinary($png);
    }

    protected function serveFile(string $path): ResponseInterface
    {
        return new Response(new Stream(fopen($path, 'rb')), 200, [
            'Content-Type'  => 'image/png',
            'Content-Length'=> (string) filesize($path),
            'Cache-Control' => 'public, max-age=' . self::CACHE_TTL,
        ]);
    }

    protected function serveBinary(string $data): ResponseInterface
    {
        $stream = fopen('php://temp', 'r+');
        fwrite($stream, $data);
        rewind($stream);
        return new Response(new Stream($stream), 200, [
            'Content-Type'  => 'image/png',
            'Content-Length'=> (string) strlen($data),
            'Cache-Control' => 'public, max-age=' . self::CACHE_TTL,
        ]);
    }

    // ──────────────────────────────────────────────────────────────
    // Renderização
    // ──────────────────────────────────────────────────────────────

    protected function render(Product $product): string
    {
        $img = imagecreatetruecolor(self::W, self::H);
        imagesavealpha($img, true);
        imagealphablending($img, true);
        imageantialias($img, true);

        // Cor primária do Flarum prevalece sobre a paleta determinística.
        // Admin controla a identidade visual da OG via Settings → Aparência.
        $primary = $this->hexToRgb((string) $this->settings->get('theme_primary_color'));
        if ($primary !== null) {
            $accent = $primary;
        } else {
            [$accent, ] = $this->themeFor($product->name);
        }

        $bg       = $this->alloc($img, self::BG);
        $ink      = $this->alloc($img, self::INK);
        $inkSoft  = $this->alloc($img, self::INK_SOFT);
        $inkMute  = $this->alloc($img, self::INK_MUTE);
        $accentC  = $this->alloc($img, $accent);
        $white    = $this->alloc($img, [255, 255, 255]);

        // Fundo
        imagefilledrectangle($img, 0, 0, self::W, self::H, $bg);

        // ─── Faixa decorativa superior (tênue, 6px) ────────────────
        imagefilledrectangle($img, 0, 0, self::W, 6, $accentC);

        // ─── Ícone (quadrado 220×220 com cantos arredondados) ──
        $iconW = 220;
        $iconR = 32;
        $iconX = self::W - $iconW - 80;
        $iconY = 80;
        $this->drawRoundRect($img, $iconX, $iconY, $iconX + $iconW, $iconY + $iconW, $iconR, $accentC);

        // Ordem de preferência pra ilustração do card:
        //   1. Imagem do produto (admin subiu em /admin/#/marketplace/products)
        //   2. Logo custom do fórum (Appearance → Logo)
        //   3. Letra inicial branca do nome do produto
        $drawn = $this->tryDrawProductImage($img, $product, $iconX, $iconY, $iconW)
            || $this->tryDrawLogo($img, $iconX, $iconY, $iconW);

        if (! $drawn) {
            $initial   = strtoupper(mb_substr($product->name, 0, 1));
            $iconFont  = $this->font('bold');
            if ($iconFont) {
                $this->drawCentered($img, $initial, $iconFont, 140, $iconX, $iconY, $iconX + $iconW, $iconY + $iconW, $white);
            }
        }

        // Recorta os cantos arredondados do quadrado — imagem cover não
        // respeita os cantos, então sobrepomos a cor de fundo nos 4 corners.
        $this->clipCorners($img, $iconX, $iconY, $iconX + $iconW, $iconY + $iconW, $iconR, self::BG);

        // ─── Conteúdo à esquerda ──────────────────────────────────
        $padX = 80;
        $cursorY = 140;

        // Título — cor accent, 66px
        $fontBold = $this->font('bold');
        $fontReg  = $this->font('regular');
        $fontMono = $this->font('mono');

        $title = $this->truncate($product->name, 30);
        if ($fontBold) {
            imagettftext($img, 54, 0, $padX, $cursorY, $accentC, $fontBold, $title);
        }
        $cursorY += 60;

        // "por {vendor}" — cinza claro, 28px
        $vendor = explode('/', (string) $product->package_name)[0] ?? 'marketplace';
        $byline = 'por ' . $vendor;
        if ($fontReg) {
            imagettftext($img, 28, 0, $padX, $cursorY, $inkMute, $fontReg, $byline);
        }
        $cursorY += 70;

        // Descrição — azul-preto (INK), 2 linhas
        if ($product->description) {
            $lines = $this->wrap($product->description, 48, 2);
            foreach ($lines as $line) {
                if ($fontReg) {
                    imagettftext($img, 24, 0, $padX, $cursorY, $ink, $fontReg, $line);
                }
                $cursorY += 38;
            }
            $cursorY += 18;
        }

        // ─── Stats monospace (em PT-BR) ──────────────────────────
        // Mostra downloads, versão e categoria. NÃO informa billing_cycle.
        $statLines = [];
        $dls = (int) ($product->downloads ?? 0);
        if ($dls > 0) {
            $statLines[] = number_format($dls, 0, ',', '.') . ' downloads';
        }
        if ($product->digital?->version) {
            $statLines[] = 'Versão ' . $product->digital->version;
        }
        if ($product->category?->name) {
            $statLines[] = '# ' . $product->category->name;
        }
        if (!empty($statLines) && $fontMono) {
            $sx = $padX;
            $sy = self::H - 150;
            foreach ($statLines as $line) {
                imagettftext($img, 20, 0, $sx, $sy, $inkSoft, $fontMono, $line);
                $sy += 30;
            }
        }

        // ─── Rodapé dark com package_name ─────────────────────────
        $footH   = 80;
        $footTop = self::H - $footH;
        imagefilledrectangle($img, 0, $footTop, self::W, self::H, $ink);

        // Package name em mono branco
        $pkg = (string) $product->package_name;
        if ($fontMono) {
            imagettftext($img, 26, 0, $padX, self::H - 28, $white, $fontMono, $pkg);
        }

        // Serialize
        ob_start();
        imagepng($img);
        $out = ob_get_clean();
        imagedestroy($img);
        return $out ?: '';
    }

    // ──────────────────────────────────────────────────────────────
    // Helpers
    // ──────────────────────────────────────────────────────────────

    protected function alloc($img, array $rgb)
    {
        return imagecolorallocate($img, $rgb[0], $rgb[1], $rgb[2]);
    }

    protected function themeFor(string $name): array
    {
        $h = 0;
        for ($i = 0; $i < strlen($name); $i++) {
            $h = (($h * 31) + ord($name[$i])) & 0x7FFFFFFF;
        }
        $theme = self::PALETTE[$h % count(self::PALETTE)];
        return [$theme['accent'], $theme['tint']];
    }

    protected function drawRoundRect($img, int $x1, int $y1, int $x2, int $y2, int $r, int $color): void
    {
        imagefilledrectangle($img, $x1 + $r, $y1, $x2 - $r, $y2, $color);
        imagefilledrectangle($img, $x1, $y1 + $r, $x2, $y2 - $r, $color);
        imagefilledellipse($img, $x1 + $r, $y1 + $r, $r * 2, $r * 2, $color);
        imagefilledellipse($img, $x2 - $r, $y1 + $r, $r * 2, $r * 2, $color);
        imagefilledellipse($img, $x1 + $r, $y2 - $r, $r * 2, $r * 2, $color);
        imagefilledellipse($img, $x2 - $r, $y2 - $r, $r * 2, $r * 2, $color);
    }

    /**
     * Pinta os 4 cantos de um retângulo com `$bgRgb` pra "recortar" o round rect.
     * Funciona como uma máscara após um imagecopyresampled — o preenchimento
     * externo ao arco volta a ser a cor do fundo da página, dando ilusão de
     * que a imagem respeita o border-radius.
     */
    protected function clipCorners($img, int $x1, int $y1, int $x2, int $y2, int $r, array $bgRgb): void
    {
        $bg = imagecolorallocate($img, $bgRgb[0], $bgRgb[1], $bgRgb[2]);

        // Para cada canto: pinta um quadrado r×r com BG, depois um quarto
        // de círculo (arco fechado) com a cor do retângulo original via
        // amostragem do pixel — mas aqui é mais simples: repintamos o canto
        // inteiro com BG e, em seguida, desenhamos um círculo completo com
        // a cor original do retângulo. Para evitar ler a cor original
        // (complexo com imagens encima), usamos IMG_ARC_* do círculo.
        //
        // Estratégia final: usa imagefilledpolygon para pintar APENAS a
        // porção "fora do arco" dos cantos.

        // Canto superior-esquerdo
        $this->clipOneCorner($img, $x1, $y1, $r, 'tl', $bg);
        // Canto superior-direito
        $this->clipOneCorner($img, $x2 - $r, $y1, $r, 'tr', $bg);
        // Canto inferior-esquerdo
        $this->clipOneCorner($img, $x1, $y2 - $r, $r, 'bl', $bg);
        // Canto inferior-direito
        $this->clipOneCorner($img, $x2 - $r, $y2 - $r, $r, 'br', $bg);
    }

    protected function clipOneCorner($img, int $x, int $y, int $r, string $which, int $bg): void
    {
        // Desenhamos pixel a pixel a região do canto que está FORA do círculo
        // — rapidinho (só r×r px = 32×32 = 1024 pixels).
        [$cx, $cy] = match ($which) {
            'tl' => [$x + $r, $y + $r],
            'tr' => [$x,      $y + $r],
            'bl' => [$x + $r, $y],
            'br' => [$x,      $y],
        };
        for ($dy = 0; $dy < $r; $dy++) {
            for ($dx = 0; $dx < $r; $dx++) {
                $px = $x + $dx;
                $py = $y + $dy;
                $ddx = $px - $cx;
                $ddy = $py - $cy;
                if ($ddx * $ddx + $ddy * $ddy > $r * $r) {
                    imagesetpixel($img, $px, $py, $bg);
                }
            }
        }
    }

    protected function drawDiamond($img, int $cx, int $cy, int $r, int $color): void
    {
        imagefilledpolygon($img, [
            $cx,     $cy - $r,
            $cx + $r, $cy,
            $cx,     $cy + $r,
            $cx - $r, $cy,
        ], $color);
    }

    protected function drawCentered($img, string $text, string $font, int $size, int $x1, int $y1, int $x2, int $y2, int $color): void
    {
        $box = imagettfbbox($size, 0, $font, $text);
        $w = abs($box[2] - $box[0]);
        $h = abs($box[7] - $box[1]);
        $cx = $x1 + (($x2 - $x1) - $w) / 2;
        $cy = $y1 + (($y2 - $y1) + $h) / 2;
        imagettftext($img, $size, 0, (int) $cx, (int) $cy, $color, $font, $text);
    }

    protected function wrap(string $text, int $perLine, int $maxLines): array
    {
        $words = preg_split('/\s+/u', trim(strip_tags($text)));
        $lines = [];
        $cur   = '';
        foreach ($words as $w) {
            if (mb_strlen($cur . ' ' . $w) > $perLine) {
                if ($cur !== '') $lines[] = $cur;
                $cur = $w;
                if (count($lines) >= $maxLines) break;
            } else {
                $cur = $cur === '' ? $w : $cur . ' ' . $w;
            }
        }
        if ($cur !== '' && count($lines) < $maxLines) $lines[] = $cur;
        if (count($lines) === $maxLines && mb_strlen(end($lines)) > $perLine - 3) {
            $lines[count($lines) - 1] = mb_substr($lines[count($lines) - 1], 0, $perLine - 3) . '...';
        }
        return $lines;
    }

    protected function truncate(string $text, int $max): string
    {
        return mb_strlen($text) > $max ? mb_substr($text, 0, $max - 1) . '…' : $text;
    }

    protected function hexToRgb(?string $hex): ?array
    {
        if ($hex === null) return null;
        $h = ltrim(trim($hex), '#');
        if (strlen($h) === 3) {
            $h = $h[0].$h[0].$h[1].$h[1].$h[2].$h[2];
        }
        if (strlen($h) !== 6 || !ctype_xdigit($h)) return null;
        return [hexdec(substr($h, 0, 2)), hexdec(substr($h, 2, 2)), hexdec(substr($h, 4, 2))];
    }

    /**
     * Tenta desenhar a imagem do PRODUTO (a foto configurada no admin
     * do marketplace em /admin/#/marketplace/products) dentro do quadrado.
     * Preenche o quadrado inteiro — cover, não contain.
     */
    protected function tryDrawProductImage($img, Product $product, int $x, int $y, int $size): bool
    {
        $filename = (string) ($product->image ?? '');
        if ($filename === '') return false;
        // basename já tira ../, mas defense-in-depth: rejeita null byte
        // e stream wrapper antes de qualquer FS call (§13.4).
        if (str_contains($filename, "\0") || str_contains($filename, '://')) return false;

        $base = realpath($this->paths->public . '/assets/marketplace');
        if ($base === false) return false;
        $candidate = $base . DIRECTORY_SEPARATOR . basename($filename);
        $abs = realpath($candidate);
        if ($abs === false) return false;
        if (! str_starts_with($abs . DIRECTORY_SEPARATOR, $base . DIRECTORY_SEPARATOR)) return false;
        if (! is_file($abs)) return false;

        return $this->drawImageCover($img, $abs, $x, $y, $size);
    }

    /**
     * Desenha uma imagem cobrindo o quadrado inteiro (object-fit: cover).
     * Escala mantendo aspect ratio e recorta as sobras.
     */
    protected function drawImageCover($img, string $abs, int $x, int $y, int $size): bool
    {
        $ext = strtolower(pathinfo($abs, PATHINFO_EXTENSION));
        try {
            $src = match ($ext) {
                'png'        => @imagecreatefrompng($abs),
                'jpg','jpeg' => @imagecreatefromjpeg($abs),
                'gif'        => @imagecreatefromgif($abs),
                'webp'       => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($abs) : null,
                default      => null,
            };
        } catch (\Throwable) {
            return false;
        }
        if (! $src) return false;

        $srcW = imagesx($src);
        $srcH = imagesy($src);
        if ($srcW <= 0 || $srcH <= 0) { imagedestroy($src); return false; }

        // Cover: escala pra preencher, pega região central.
        $scale  = max($size / $srcW, $size / $srcH);
        $cropW  = (int) ($size / $scale);
        $cropH  = (int) ($size / $scale);
        $cropX  = (int) (($srcW - $cropW) / 2);
        $cropY  = (int) (($srcH - $cropH) / 2);

        imagealphablending($src, true);
        imagesavealpha($src, true);
        imagecopyresampled($img, $src, $x, $y, $cropX, $cropY, $size, $size, $cropW, $cropH);
        imagedestroy($src);
        return true;
    }

    /**
     * Tenta desenhar o logo do fórum dentro do quadrado do ícone.
     * Funciona com PNG/JPG/GIF/WEBP. SVG não é suportado (usaria Imagick),
     * então volta ao fallback (letra inicial).
     *
     * Retorna true se conseguiu desenhar.
     */
    protected function tryDrawLogo($img, int $x, int $y, int $size): bool
    {
        $logoPath = (string) $this->settings->get('logo_path');
        if ($logoPath === '') return false;

        // Path traversal hardening (§13.4): admin-controlled setting que
        // se contiver `../` ou null byte resolveria pra fora de /assets/.
        // GD parsearia o arquivo arbitrário → existence oracle + parser
        // bug surface (CVE-2023-40033 family).
        if (str_contains($logoPath, "\0") || str_contains($logoPath, '://')) {
            return false;
        }
        $base = realpath($this->paths->public . '/assets');
        if ($base === false) return false;
        // ltrim de separadores E NUL pra neutralizar absolute paths/wrappers.
        $candidate = $base . DIRECTORY_SEPARATOR . ltrim($logoPath, "/\\");
        $abs = realpath($candidate);
        if ($abs === false) return false;
        $baseSep = $base . DIRECTORY_SEPARATOR;
        if (! str_starts_with($abs . DIRECTORY_SEPARATOR, $baseSep)) return false;
        if (! is_file($abs)) return false;

        $ext = strtolower(pathinfo($abs, PATHINFO_EXTENSION));
        $src = null;

        try {
            $src = match ($ext) {
                'png'        => @imagecreatefrompng($abs),
                'jpg','jpeg' => @imagecreatefromjpeg($abs),
                'gif'        => @imagecreatefromgif($abs),
                'webp'       => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($abs) : null,
                default      => null, // svg não suportado sem Imagick
            };
        } catch (\Throwable) {
            return false;
        }

        if (! $src) return false;

        $srcW = imagesx($src);
        $srcH = imagesy($src);
        if ($srcW <= 0 || $srcH <= 0) { imagedestroy($src); return false; }

        // Contain dentro do quadrado com 28px de padding
        $pad    = 28;
        $boxW   = $size - $pad * 2;
        $boxH   = $size - $pad * 2;
        $scale  = min($boxW / $srcW, $boxH / $srcH);
        $drawW  = (int) ($srcW * $scale);
        $drawH  = (int) ($srcH * $scale);
        $drawX  = $x + $pad + (int) (($boxW - $drawW) / 2);
        $drawY  = $y + $pad + (int) (($boxH - $drawH) / 2);

        imagealphablending($src, true);
        imagesavealpha($src, true);
        imagecopyresampled($img, $src, $drawX, $drawY, 0, 0, $drawW, $drawH, $srcW, $srcH);
        imagedestroy($src);
        return true;
    }

    protected function font(string $style): ?string
    {
        $candidates = match ($style) {
            'bold' => [
                'C:\Windows\Fonts\seguisb.ttf',
                'C:\Windows\Fonts\arialbd.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
            ],
            'mono' => [
                'C:\Windows\Fonts\consola.ttf',
                'C:\Windows\Fonts\cour.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf',
            ],
            default => [
                'C:\Windows\Fonts\segoeui.ttf',
                'C:\Windows\Fonts\arial.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
            ],
        };

        foreach ($candidates as $p) {
            if (is_file($p)) return $p;
        }
        return null;
    }
}
