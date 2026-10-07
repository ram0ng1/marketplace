<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Filesystem\FilesystemAdapter;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;
use League\Flysystem\Filesystem;
use League\Flysystem\Local\LocalFilesystemAdapter;
use Mockery;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Service\Image\ProductImageVariants;

/**
 * Variantes WebP das imagens públicas: o front deriva a URL do nome do arquivo
 * (js/src/common/utils/mpImage.ts), então nome aceito, caminho e limites de
 * tamanho precisam ficar estáveis.
 */
final class ProductImageVariantsTest extends TestCase
{
    private string $root;

    private FilesystemAdapter $disk;

    private ProductImageVariants $variants;

    protected function setUp(): void
    {
        parent::setUp();

        if (! function_exists('imagewebp')) {
            $this->markTestSkipped('GD sem suporte a WebP.');
        }

        $this->root = sys_get_temp_dir().'/mp-variants-'.bin2hex(random_bytes(4));
        mkdir($this->root);
        $adapter = new LocalFilesystemAdapter($this->root);
        $this->disk = new FilesystemAdapter(new Filesystem($adapter), $adapter);

        $factory = Mockery::mock(FilesystemFactory::class);
        $factory->shouldReceive('disk')->with('marketplace-public')->andReturn($this->disk);

        $this->variants = new ProductImageVariants($factory, new ImageManager(new Driver()), new NullLogger());
    }

    protected function tearDown(): void
    {
        if (isset($this->root)) {
            $this->disk->deleteDirectory('opt');
            foreach ($this->disk->files() as $f) {
                $this->disk->delete($f);
            }
            @rmdir($this->root);
        }
        Mockery::close();
        parent::tearDown();
    }

    /** @return list<array{string, bool}> */
    public static function names(): array
    {
        return [
            ['prod_8_fd9a303e.png', true],
            ['bundle_2_b854fa02.JPG', true],
            ['prod_1_ab.webp', true],
            ['prod_1_9e7a68d1.gif', false],
            ['logo.svg', false],
            ['../config.php.png', false],
            ['.hidden.png', false],
            ['a/b.png', false],
            ['x..png', false],
        ];
    }

    #[DataProvider('names')]
    public function test_supported_names(string $file, bool $expected): void
    {
        $this->assertSame($expected, ProductImageVariants::supports($file));
    }

    public function test_path_matches_the_frontend_convention(): void
    {
        $this->assertSame('opt/prod_8_fd9a303e.lg.webp', ProductImageVariants::path('prod_8_fd9a303e.png', 'lg'));
        $this->assertSame('opt/a.b.sm.webp', ProductImageVariants::path('a.b.jpeg', 'sm'));
    }

    public function test_generates_both_webp_variants_without_upscaling(): void
    {
        $this->disk->put('prod_1_big.png', $this->png(2000, 1000));
        $this->disk->put('prod_2_small.png', $this->png(100, 50));

        $this->assertTrue($this->variants->generate('prod_1_big.png'));
        $this->assertTrue($this->variants->generate('prod_2_small.png'));

        $this->assertSame([1600, 800], $this->dimensions('opt/prod_1_big.lg.webp'));
        $this->assertSame([320, 160], $this->dimensions('opt/prod_1_big.sm.webp'));
        $this->assertSame([100, 50], $this->dimensions('opt/prod_2_small.lg.webp'));
        $this->assertTrue($this->variants->has('prod_1_big.png', 'sm'));
        $this->assertFalse($this->variants->has('prod_3_none.png', 'sm'));
    }

    public function test_refuses_images_above_the_pixel_ceiling(): void
    {
        $this->disk->put('prod_9_bomb.png', $this->pngHeader(20000, 20000));

        $this->assertFalse($this->variants->generate('prod_9_bomb.png'));
        $this->assertFalse($this->disk->exists('opt/prod_9_bomb.sm.webp'));
    }

    private function png(int $w, int $h): string
    {
        $im = imagecreatetruecolor($w, $h);
        imagefill($im, 0, 0, imagecolorallocate($im, 200, 80, 60));
        ob_start();
        imagepng($im);

        return (string) ob_get_clean();
    }

    /** Cabeçalho PNG válido (assinatura + IHDR) declarando dimensões arbitrárias. */
    private function pngHeader(int $w, int $h): string
    {
        $ihdr = pack('NNCCCCC', $w, $h, 8, 2, 0, 0, 0);

        return "\x89PNG\r\n\x1a\n".pack('N', 13).'IHDR'.$ihdr.pack('N', crc32('IHDR'.$ihdr));
    }

    /** @return array{int, int} */
    private function dimensions(string $path): array
    {
        $info = getimagesizefromstring((string) $this->disk->get($path));
        $this->assertSame('image/webp', $info['mime']);

        return [$info[0], $info[1]];
    }
}
