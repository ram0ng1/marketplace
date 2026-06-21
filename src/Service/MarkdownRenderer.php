<?php

namespace Ramon\Marketplace\Service;

use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use League\CommonMark\Environment\Environment;
use League\CommonMark\Extension\CommonMark\CommonMarkCoreExtension;
use League\CommonMark\Extension\GithubFlavoredMarkdownExtension;
use League\CommonMark\MarkdownConverter;

/**
 * Renderiza Markdown (GitHub-flavored) para HTML seguro. Este é o único
 * ponto de saída de HTML de README: `html_input => strip` remove HTML
 * cru embutido e `allow_unsafe_links => false` neutraliza links
 * `javascript:` — as duas defesas de XSS. O resultado é cacheado por
 * hash do fonte no disco de cache.
 */
class MarkdownRenderer
{
    protected const CACHE_DIR = 'readme';

    protected ?MarkdownConverter $converter = null;

    public function __construct(
        protected FilesystemFactory $filesystem,
    ) {}

    public function renderReadme(string $markdown, ?string $repo = null, string $branch = 'HEAD'): string
    {
        if (trim($markdown) === '') return '';

        $cacheKey = self::CACHE_DIR . '/' . sha1($markdown . '|' . (string) $repo . '|' . $branch) . '.html';
        $disk = $this->filesystem->disk('marketplace-cache');

        try {
            if ($disk->exists($cacheKey)) {
                return (string) $disk->get($cacheKey);
            }
        } catch (\Throwable) {
            /* cache indisponível — segue renderizando */
        }

        $html = $this->converter()->convert($markdown)->getContent();
        if ($repo) {
            $html = $this->absolutizeUrls($html, $repo, $branch);
        }

        try {
            $disk->put($cacheKey, $html);
        } catch (\Throwable) {
            /* falha de cache não impede a entrega */
        }

        return $html;
    }

    /**
     * Reescreve caminhos relativos do README para URLs absolutas do GitHub:
     * imagens apontam para raw.githubusercontent (servível inline) e links
     * para o blob do repo. URLs já absolutas (http/https/mailto/âncoras/data)
     * são preservadas — inclusive badges externas, que dependem do repo ser
     * público para carregar.
     */
    protected function absolutizeUrls(string $html, string $repo, string $branch): string
    {
        $isAbsolute = fn (string $u): bool => (bool) preg_match('~^(https?:|mailto:|data:|//|#)~i', $u);

        $html = preg_replace_callback('/<img\b[^>]*\bsrc=("|\')(.*?)\1/i', function ($m) use ($repo, $branch, $isAbsolute) {
            $url = $m[2];
            if ($isAbsolute($url)) return $m[0];
            $abs = 'https://raw.githubusercontent.com/' . $repo . '/' . $branch . '/' . ltrim($url, '/');
            return str_replace($m[1] . $url . $m[1], $m[1] . $abs . $m[1], $m[0]);
        }, $html) ?? $html;

        $html = preg_replace_callback('/<a\b[^>]*\bhref=("|\')(.*?)\1/i', function ($m) use ($repo, $branch, $isAbsolute) {
            $url = $m[2];
            if ($isAbsolute($url)) return $m[0];
            $abs = 'https://github.com/' . $repo . '/blob/' . $branch . '/' . ltrim($url, '/');
            return str_replace($m[1] . $url . $m[1], $m[1] . $abs . $m[1], $m[0]);
        }, $html) ?? $html;

        return $html;
    }

    protected function converter(): MarkdownConverter
    {
        if ($this->converter === null) {
            $environment = new Environment([
                'html_input'         => 'strip',
                'allow_unsafe_links' => false,
            ]);
            $environment->addExtension(new CommonMarkCoreExtension());
            $environment->addExtension(new GithubFlavoredMarkdownExtension());
            $this->converter = new MarkdownConverter($environment);
        }
        return $this->converter;
    }
}
