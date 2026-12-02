<?php

/**
 * MASAR - Central Application Configuration
 *
 * General, environment-driven application settings. Fixed business values
 * (roles, statuses, limits) live in `app/config/constants.php`; infrastructure
 * settings live in their dedicated files (`database.php`, `mail.php`,
 * `upload.php`).
 *
 * Every value has a safe default so the application boots without a `.env`.
 */

return [
    /*
    |--------------------------------------------------------------------------
    | Application
    |--------------------------------------------------------------------------
    */

    'name'              => 'MASAR',
    'environment'       => getenv('APP_ENV') ?: 'development',
    'debug'             => filter_var(getenv('APP_DEBUG') ?: false, FILTER_VALIDATE_BOOLEAN),
    'url'               => getenv('APP_URL') ?: 'http://localhost',
    'frontend_url'      => getenv('FRONTEND_URL') ?: 'http://localhost:3000',
    'api_prefix'        => '/api/v1',
    'timezone'          => getenv('APP_TIMEZONE') ?: 'Africa/Cairo',
    'locale'            => 'en',
    'supported_locales' => ['en'],
    'date_format'       => 'Y-m-d',
    'datetime_format'   => 'Y-m-d H:i:s',

    /*
    |--------------------------------------------------------------------------
    | Pagination
    |--------------------------------------------------------------------------
    |
    | Authoritative runtime source for pagination. The legacy `DEFAULT_*`
    | constants in `constants.php` and the `PAGINATION_*` fallbacks in
    | `app/shared/functions/pagination.php` mirror these values for backward
    | compatibility only.
    |
    */

    'pagination' => [
        'default_page'     => 1,
        'default_per_page' => 20,
        'max_per_page'     => 100,
    ],

    /*
    |--------------------------------------------------------------------------
    | Authentication and Cookies
    |--------------------------------------------------------------------------
    */

    'password' => [
        'algorithm' => PASSWORD_DEFAULT,
    ],

    'auth' => [
        'token_expiration'    => 60 * 60 * 24 * 7,   // 7 days
        'remember_expiration' => 60 * 60 * 24 * 30,  // 30 days
        'cookie_name'         => 'MASAR_REMEMBER',
        'cookie_path'         => '/',
        'cookie_secure'       => filter_var(getenv('SECURE_COOKIES') ?: false, FILTER_VALIDATE_BOOLEAN),
        'cookie_httponly'     => true,
        'cookie_samesite'     => 'Lax',
    ],

    /*
    |--------------------------------------------------------------------------
    | API Response Envelope
    |--------------------------------------------------------------------------
    */

    'response' => [
        'success_key' => 'success',
        'message_key' => 'message',
        'data_key'    => 'data',
        'errors_key'  => 'errors',
    ],

    /*
    |--------------------------------------------------------------------------
    | CORS
    |--------------------------------------------------------------------------
    |
    | The authoritative CORS source. `app/config/cors.php` forwards to this
    | block so existing `require`s keep working without duplicating defaults.
    |
    */

    'cors' => [
        'allowed_origins' => array_filter(array_map('trim', preg_split(
            '/\s*,\s*/',
            (string) (getenv('CORS_ALLOWED_ORIGINS') ?: 'http://localhost:3000,http://localhost:5173')
        ))),
        'allowed_methods'   => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        'allowed_headers'   => ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With'],
        'exposed_headers'   => ['Content-Type', 'Authorization', 'X-CSRF-Token'],
        'allow_credentials' => true,
        'max_age'           => 86400,
        'development'       => strtolower(trim((string) (getenv('APP_ENV') ?: 'development'))) === 'development',
    ],

    /*
    |--------------------------------------------------------------------------
    | Logging
    |--------------------------------------------------------------------------
    */

    'logging' => [
        'enabled' => filter_var(getenv('LOGGING_ENABLED') ?: true, FILTER_VALIDATE_BOOLEAN),
        'path'    => getenv('LOG_DIR') ?: __DIR__ . '/../../storage/logs',
        'file'    => getenv('LOG_FILE') ?: 'app.log',
    ],
];
