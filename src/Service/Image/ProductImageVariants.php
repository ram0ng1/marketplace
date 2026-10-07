<?php

namespace Ramon\Marketplace\Service\Image;

use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Intervention\Image\ImageManager;
use Psr\Log\LoggerInterface;

/**
 * Variantes WebP redimensionadas das imagens públicas do marketplace (produto,
 * bundle), no molde do AvatarUploader do core. O arquivo original continua
 * intocado: as variantes moram em `opt/` com nome derivado dele, então o front
 * monta a URL sem nenhum campo novo na API e cai no original se faltar uma.
 */
class ProductImageVariants
{
    public const DIR = 'opt';

    /** Largura máxima de cada variante (nunca amplia). */
    public const SIZES = ['lg' => 1600, 'sm' => 320];

    /**
     * Teto de pixels para decodificar: o GD aloca ~4 bytes por pixel, então
     * 16 MP ≈ 64 MB. Acima disso (image bomb ou foto gigante) não gera variante
     * e o front segue usando o original.
     */
    private const MAX_PIXELS = 16_000_000;

    private const QUALITY = 80;

    public function __construct(
        protected FilesystemFactory $filesystem,
        protected ImageManager $images,
        protected LoggerInterface $logger,
    ) {}

    public static function supports(string $file): bool
    {
        return preg_match('/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,179}\.(png|jpe?g|webp)$/i', $file) === 1
            && ! str_contains($file, '..');
    }

    public static function path(string $file, string $size): string
    {
        return self::DIR.'/'.pathinfo($file, PATHINFO_FILENAME).'.'.$size.'.webp';
    }

    public function has(string $file, string $size): bool
    {
        return self::supports($file)
            && $this->filesystem->disk('marketplace-public')->exists(self::path($file, $size));
    }

    /**
     * Gera as variantes que faltam (ou todas, com `$force`). Best-effort: falha
     * só é registrada no log; o original já foi salvo e continua servindo.
     */
    public function generate(string $file, bool $force = false): bool
    {
        if (! self::supports($file)) {
            return false;
        }

        $disk = $this->filesystem->disk('marketplace-public');

        $missing = array_filter(
            self::SIZES,
            fn (string $size) => $force || ! $disk->exists(self::path($file, $size)),
            ARRAY_FILTER_USE_KEY,
        );
        if ($missing === []) {
            return true;
        }

        try {
            $bytes = $disk->get($file);
            if (! is_string($bytes) || $bytes === '') {
                return false;
            }

            $info = @getimagesizefromstring($bytes);
            if ($info === false || $info[0] * $info[1] > self::MAX_PIXELS) {
                return false;
            }

            foreach ($missing as $size => $width) {
                $image = $this->images->read($bytes);
                $image->scaleDown(width: $width);
                $disk->put(self::path($file, $size), (string) $image->toWebp(quality: self::QUALITY));
            }

            return true;
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] variantes de imagem falharam: '.$e->getMessage(), ['file' => $file]);

            return false;
        }
    }
}
