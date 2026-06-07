<?php

/**
 * Router para o servidor embutido do PHP (`php -S ... -t public router.php`) no
 * benchmark de performance. Serve arquivos reais de public/ (assets) e roteia
 * todo o resto para o front controller public/index.php. Sem isso o servidor
 * embutido devolve 404 em rotas SPA (/shop, /product/1, /cart), porque não tem
 * fallback para o index.
 */

$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if ($uri !== '/' && is_file(__DIR__ . '/public' . $uri)) {
    return false; // deixa o servidor embutido servir o asset estático de public/
}

require __DIR__ . '/public/index.php';
