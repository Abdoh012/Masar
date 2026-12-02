<?php

/**
 * MASAR CORS Configuration
 *
 * Compatibility layer only. The authoritative CORS settings live in the
 * central application configuration (`app/config/app.php` -> `cors`). This
 * file exists so existing `require` calls keep working and always forwards to
 * that single source instead of maintaining a second, divergent copy.
 */

return (static function (): array {
    global $app_config;

    if (is_array($app_config) && isset($app_config['cors']) && is_array($app_config['cors'])) {
        return $app_config['cors'];
    }

    $central = require __DIR__ . '/app.php';

    return is_array($central['cors'] ?? null) ? $central['cors'] : [];
})();
