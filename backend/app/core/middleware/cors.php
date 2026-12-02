<?php

/**
 * MASAR CORS Middleware
 *
 * Handles Cross-Origin Resource Sharing (CORS)
 * between the frontend application and PHP backend API.
 */

require_once __DIR__ . '/../http/request.php';


/*
|--------------------------------------------------------------------------
| Handle CORS
|--------------------------------------------------------------------------
*/

function middleware_cors(): void
{
    // Load the (single-source) CORS configuration once per request.
    static $cors_config = null;

    if (!is_array($cors_config)) {
        $cors_config = require __DIR__ . '/../../config/cors.php';
    }

    $origin = request_header('Origin') ?? '';
    $allowed_origins = $cors_config['allowed_origins'] ?? [];
    $allow_credentials = !empty($cors_config['allow_credentials']);

    if ($origin !== '' && in_array($origin, $allowed_origins, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    }

    $allowed_methods = implode(', ', $cors_config['allowed_methods'] ?? ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
    $allowed_headers = implode(', ', $cors_config['allowed_headers'] ?? ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With']);
    $exposed_headers = implode(', ', $cors_config['exposed_headers'] ?? ['Content-Type', 'Authorization', 'X-CSRF-Token']);
    $max_age = (int) ($cors_config['max_age'] ?? 86400);

    header('Access-Control-Allow-Methods: ' . $allowed_methods);
    header('Access-Control-Allow-Headers: ' . $allowed_headers);
    header('Access-Control-Expose-Headers: ' . $exposed_headers);
    header('Access-Control-Allow-Credentials: ' . ($allow_credentials ? 'true' : 'false'));
    header('Access-Control-Max-Age: ' . $max_age);

    if (request_method() === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}


/*
|--------------------------------------------------------------------------
| Handle CORS
|--------------------------------------------------------------------------
*/

function cors_handle(): void
{
    middleware_cors();
}