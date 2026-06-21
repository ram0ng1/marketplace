<?php

namespace Ramon\Marketplace\Service;

use Flarum\Formatter\Formatter;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;

/**
 * Renderiza texto rico (markdown + bbcode) com o formatter do Flarum
 * (s9e, XSS-safe) e CACHEIA o HTML por hash do conteúdo no disco de
 * cache. O parse do s9e é caro; sem cache, cada visualização de changelog
 * pagava o custo de novo — agora só na primeira vez por conteúdo.
 */
class RichTextRenderer
{
    protected const CACHE_DIR = 'richtext';

    public function __construct(
        protected Formatter $formatter,
        protected FilesystemFactory $filesystem,
    ) {}

    public function render(?string $text): ?string
    {
        $text = trim((string) $text);
        if ($text === '') return null;

        $key = self::CACHE_DIR . '/' . sha1($text) . '.html';
        $disk = $this->filesystem->disk('marketplace-cache');

        try {
            if ($disk->exists($key)) {
                return (string) $disk->get($key);
            }
        } catch (\Throwable) {
            /* cache indisponível — segue renderizando */
        }

        try {
            $html = $this->formatter->render($this->formatter->parse($text));
        } catch (\Throwable) {
            $html = nl2br(htmlspecialchars($text, ENT_QUOTES));
        }

        try {
            $disk->put($key, $html);
        } catch (\Throwable) {
            /* falha de cache não impede a entrega */
        }

        return $html;
    }
}
