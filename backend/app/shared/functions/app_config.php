<?php

/**
 * MASAR - Application Configuration Functions
 *
 * Helpers for reading the central application configuration.
 */

/*
|--------------------------------------------------------------------------
| Central Application Configuration
|--------------------------------------------------------------------------
|
| The authoritative source for the application configuration is
| `app/config/app.php`. It is loaded exactly once per process and cached
| here, so every caller receives the configuration array itself and never
| the boolean return value produced by a repeated `require_once`.
|

*/

function app_load_config(): array
{
    static $app_config = null;

    if ($app_config === null) {
        $app_config = require __DIR__ . '/../../config/app.php';
    }

    return $app_config;
}
