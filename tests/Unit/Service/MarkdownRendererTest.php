<?php

namespace Tests\Unit\Service;

use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\MarkdownRenderer;

/**
 * Garante que o README renderizado é HTML seguro: HTML cru é removido e
 * links javascript: são neutralizados — as duas defesas de XSS do
 * MarkdownRenderer. Tabelas/listas GFM continuam renderizando.
 */
#[Group('security')]
final class MarkdownRendererTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private function renderer(): MarkdownRenderer
    {
        /* Disco mockado que nunca serve cache, forçando a renderização real. */
        $disk = Mockery::mock();
        $disk->shouldReceive('exists')->andReturn(false);
        $disk->shouldReceive('put')->andReturnNull();

        $factory = Mockery::mock(FilesystemFactory::class);
        $factory->shouldReceive('disk')->with('marketplace-cache')->andReturn($disk);

        return new MarkdownRenderer($factory);
    }

    public function test_strips_raw_html_script(): void
    {
        $html = $this->renderer()->renderReadme("# Title\n\n<script>alert(1)</script>\n");
        $this->assertStringNotContainsString('<script', $html);
    }

    public function test_neutralizes_javascript_links(): void
    {
        $html = $this->renderer()->renderReadme('[click](javascript:alert(1))');
        $this->assertStringNotContainsString('javascript:', $html);
    }

    public function test_renders_gfm_tables(): void
    {
        $md = "| a | b |\n|---|---|\n| 1 | 2 |\n";
        $html = $this->renderer()->renderReadme($md);
        $this->assertStringContainsString('<table', $html);
    }

    public function test_empty_input_returns_empty_string(): void
    {
        $this->assertSame('', $this->renderer()->renderReadme("   \n  "));
    }

    public function test_relative_urls_absolutized_and_absolute_preserved(): void
    {
        $md = "![logo](docs/logo.png)\n\n![ci](https://example.com/badge.svg)";
        $html = $this->renderer()->renderReadme($md, 'owner/repo');
        $this->assertStringContainsString('https://raw.githubusercontent.com/owner/repo/HEAD/docs/logo.png', $html);
        $this->assertStringContainsString('https://example.com/badge.svg', $html);
        $this->assertStringNotContainsString('HEAD/https://', $html);
    }
}
