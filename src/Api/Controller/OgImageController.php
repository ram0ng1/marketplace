<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Paths;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Contracts\Filesystem\Filesystem;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;

class OgImageController implements RequestHandlerInterface
{
    public const W = 1200;
    public const H = 630;
    public const CACHE_TTL = 3600;
    protected const CACHE_SUBDIR = 'og';

    protected const PALETTE = [
        ['accent' => [78,  196, 106], 'tint' => [78,  196, 106, 22]],
        ['accent' => [63,  136, 246], 'tint' => [63,  136, 246, 22]],
        ['accent' => [139, 92,  246], 'tint' => [139, 92,  246, 22]],
        ['accent' => [231, 103, 46],  'tint' => [231, 103, 46,  22]],
        ['accent' => [234, 88,  12],  'tint' => [234, 88,  12,  22]],
        ['accent' => [14,  165, 233], 'tint' => [14,  165, 233, 22]],
        ['accent' => [236, 72,  153], 'tint' => [236, 72,  153, 22]],
        ['accent' => [16,  185, 129], 'tint' => [16,  185, 129, 22]],
    ];

    protected const BG       = [251, 251, 252];
    protected const INK      = [24,  27,  36];
    protected const INK_SOFT = [88,  94,  110];
    protected const INK_MUTE = [146, 152, 170];

    public function __construct(
        protected Paths $paths,
        protected SettingsRepositoryInterface $settings,
        protected FilesystemFactory $filesystem,
        protected CacheRepository $cache,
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

        if ($product->isPrivate()) {
            return new JsonResponse(['error' => 'not_found'], 404);
        }

        if (! function_exists('imagecreatetruecolor')) {
            return new JsonResponse(['error' => 'gd_not_installed'], 500);
        }

        $stamp = $product->updated_at?->getTimestamp() ?? 0;
        $vis   = ($product->active ? '1' : '0') . '|' . ($product->visibility ?? 'public') . '|' . ($product->private ? '1' : '0');
        $key   = md5($package . '|' . $stamp . '|' . $vis);
        $cacheKey = self::CACHE_SUBDIR.'/'.$key.'.png';

        $disk = $this->filesystem->disk('marketplace-public');

        if ($disk->exists($cacheKey)) {
            $age = time() - (int) $disk->lastModified($cacheKey);
            if ($age >= 0 && $age < self::CACHE_TTL) {
                return $this->serveFromDisk($disk, $cacheKey);
            }
        }

        return $this->serveBinary($this->generateCached($disk, $cacheKey, $product));
    }

    protected function serveFromDisk(Filesystem $disk, string $key): ResponseInterface
    {
        $stream = $disk->readStream($key);
        $size = (int) ($disk->size($key) ?: 0);
        return new Response(new Stream($stream), 200, [
            'Content-Type'   => 'image/png',
            'Content-Length' => (string) $size,
            'Cache-Control'  => 'public, max-age=' . self::CACHE_TTL,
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

    /**
     * Gera (ou reaproveita) o PNG sob um lock de cache atômico. Sem ele,
     * N requisições concorrentes para a mesma imagem em cache frio
     * disparam N renders GD simultâneos — cada um aloca vários MB de heap
     * para a tela de 1200×630, multiplicando o pico de memória por worker.
     */
    protected function generateCached(Filesystem $disk, string $cacheKey, Product $product): string
    {
        $lock = $this->makeLock('mp.ogimg.' . md5($cacheKey));
        if ($lock === null) {
            return $this->renderAndStore($disk, $cacheKey, $product);
        }

        try {
            $lock->block(10);
        } catch (\Throwable) {
            // não conseguiu o lock a tempo — gera assim mesmo, sem travar a request
            return $this->renderAndStore($disk, $cacheKey, $product);
        }

        try {
            // o worker que segurava o lock pode já ter populado o cache
            if ($disk->exists($cacheKey)) {
                $cached = $disk->get($cacheKey);
                if (is_string($cached) && $cached !== '') {
                    return $cached;
                }
            }
            return $this->renderAndStore($disk, $cacheKey, $product);
        } finally {
            $lock->release();
        }
    }

    protected function renderAndStore(Filesystem $disk, string $cacheKey, Product $product): string
    {
        $png = $this->render($product);
        try {
            $disk->put($cacheKey, $png);
        } catch (\Throwable) {
        }
        return $png;
    }

    /**
     * Cria um lock de cache. Devolve null quando o store de cache não
     * suporta locks atômicos — nesse caso o caller cai no caminho sem lock,
     * preservando o comportamento original.
     */
    protected function makeLock(string $name): ?\Illuminate\Contracts\Cache\Lock
    {
        $store = $this->cache->getStore();
        if (! $store instanceof \Illuminate\Contracts\Cache\LockProvider) {
            return null;
        }
        try {
            return $store->lock($name, 15);
        } catch (\Throwable) {
            return null;
        }
    }

    protected function render(Product $product): string
    {
        $img = imagecreatetruecolor(self::W, self::H);
        imagesavealpha($img, true);
        imagealphablending($img, true);
        imageantialias($img, true);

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

        imagefilledrectangle($img, 0, 0, self::W, self::H, $bg);

        imagefilledrectangle($img, 0, 0, self::W, 6, $accentC);

        $iconW = 220;
        $iconR = 32;
        $iconX = self::W - $iconW - 80;
        $iconY = 80;
        $this->drawRoundRect($img, $iconX, $iconY, $iconX + $iconW, $iconY + $iconW, $iconR, $accentC);

        $drawn = $this->tryDrawProductImage($img, $product, $iconX, $iconY, $iconW)
            || $this->tryDrawLogo($img, $iconX, $iconY, $iconW);

        if (! $drawn) {
            $initial   = strtoupper(mb_substr($product->name, 0, 1));
            $iconFont  = $this->font('bold');
            if ($iconFont) {
                $this->drawCentered($img, $initial, $iconFont, 140, $iconX, $iconY, $iconX + $iconW, $iconY + $iconW, $white);
            }
        }

        $this->clipCorners($img, $iconX, $iconY, $iconX + $iconW, $iconY + $iconW, $iconR, self::BG);

        $padX = 80;
        $cursorY = 140;

        $fontBold = $this->font('bold');
        $fontReg  = $this->font('regular');
        $fontMono = $this->font('mono');

        $title = $this->truncate($product->name, 30);
        if ($fontBold) {
            imagettftext($img, 54, 0, $padX, $cursorY, $accentC, $fontBold, $title);
        }
        $cursorY += 60;

        $vendor = explode('/', (string) $product->package_name)[0] ?? 'marketplace';
        $byline = 'por ' . $vendor;
        if ($fontReg) {
            imagettftext($img, 28, 0, $padX, $cursorY, $inkMute, $fontReg, $byline);
        }
        $cursorY += 70;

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

        $footH   = 80;
        $footTop = self::H - $footH;
        imagefilledrectangle($img, 0, $footTop, self::W, self::H, $ink);

        $pkg = (string) $product->package_name;
        if ($fontMono) {
            imagettftext($img, 26, 0, $padX, self::H - 28, $white, $fontMono, $pkg);
        }

        ob_start();
        imagepng($img);
        $out = ob_get_clean();
        imagedestroy($img);
        return $out ?: '';
    }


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

    protected function clipCorners($img, int $x1, int $y1, int $x2, int $y2, int $r, array $bgRgb): void
    {
        $bg = imagecolorallocate($img, $bgRgb[0], $bgRgb[1], $bgRgb[2]);


        $this->clipOneCorner($img, $x1, $y1, $r, 'tl', $bg);
        $this->clipOneCorner($img, $x2 - $r, $y1, $r, 'tr', $bg);
        $this->clipOneCorner($img, $x1, $y2 - $r, $r, 'bl', $bg);
        $this->clipOneCorner($img, $x2 - $r, $y2 - $r, $r, 'br', $bg);
    }

    protected function clipOneCorner($img, int $x, int $y, int $r, string $which, int $bg): void
    {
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

    protected function tryDrawProductImage($img, Product $product, int $x, int $y, int $size): bool
    {
        $filename = (string) ($product->image ?? '');
        if ($filename === '') return false;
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

    protected function tryDrawLogo($img, int $x, int $y, int $size): bool
    {
        $logoPath = (string) $this->settings->get('logo_path');
        if ($logoPath === '') return false;

        if (str_contains($logoPath, "\0") || str_contains($logoPath, '://')) {
            return false;
        }
        $base = realpath($this->paths->public . '/assets');
        if ($base === false) return false;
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
                default      => null,
            };
        } catch (\Throwable) {
            return false;
        }

        if (! $src) return false;

        $srcW = imagesx($src);
        $srcH = imagesy($src);
        if ($srcW <= 0 || $srcH <= 0) { imagedestroy($src); return false; }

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

    /**
     * Resolve um arquivo de fonte TTF para o estilo pedido.
     *
     * Um TTF empacotado em `resources/fonts/` (ver o README de lá) tem
     * prioridade máxima — é o único candidato garantido em imagens Docker
     * mínimas/Alpine, onde nenhuma fonte de sistema existe. Os candidatos
     * de sistema seguem como fallback (Windows, distros Linux comuns,
     * macOS). Se nada resolver, `font()` devolve null e o caller pula o
     * texto — a imagem ainda renderiza, sem títulos.
     */
    protected function font(string $style): ?string
    {
        $bundled = __DIR__ . '/../../../resources/fonts';

        $candidates = match ($style) {
            'bold' => [
                $bundled . '/marketplace-bold.ttf',
                'C:\Windows\Fonts\seguisb.ttf',
                'C:\Windows\Fonts\arialbd.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
                '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
                '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
                '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
                '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
            ],
            'mono' => [
                $bundled . '/marketplace-mono.ttf',
                'C:\Windows\Fonts\consola.ttf',
                'C:\Windows\Fonts\cour.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf',
                '/usr/share/fonts/TTF/DejaVuSansMono.ttf',
                '/usr/share/fonts/dejavu/DejaVuSansMono.ttf',
                '/System/Library/Fonts/Menlo.ttc',
            ],
            default => [
                $bundled . '/marketplace-regular.ttf',
                'C:\Windows\Fonts\segoeui.ttf',
                'C:\Windows\Fonts\arial.ttf',
                '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
                '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
                '/usr/share/fonts/TTF/DejaVuSans.ttf',
                '/usr/share/fonts/dejavu/DejaVuSans.ttf',
                '/System/Library/Fonts/Supplemental/Arial.ttf',
            ],
        };

        foreach ($candidates as $p) {
            if (is_file($p)) return $p;
        }
        return null;
    }
}
