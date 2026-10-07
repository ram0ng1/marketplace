<?php

declare(strict_types=1);

namespace Tests\Unit\Support;

use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Support\LikePattern;

/**
 * Curingas digitados na busca (`%`, `_`, `\`) casam literalmente, e um
 * `?search[]=` não vira a string "Array".
 */
final class LikePatternTest extends TestCase
{
    public function test_escapes_wildcards(): void
    {
        $this->assertSame('%abc%', LikePattern::contains('abc'));
        $this->assertSame('%100\%%', LikePattern::contains('100%'));
        $this->assertSame('%a\_b%', LikePattern::contains('a_b'));
        $this->assertSame('%c:\\\\x%', LikePattern::contains('c:\\x'));
    }

    public function test_param_only_accepts_strings(): void
    {
        $this->assertSame('foo', LikePattern::param(['search' => '  foo ']));
        $this->assertSame('', LikePattern::param(['search' => ['x']]));
        $this->assertSame('', LikePattern::param([]));
        $this->assertSame('bar', LikePattern::param(['q' => 'bar'], 'q'));
    }
}
