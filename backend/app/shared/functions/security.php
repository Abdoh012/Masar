<?php

/**
 * MASAR Security Helpers
 *
 * Centralized protection for high-risk auth flows.
 */

require_once __DIR__ . '/../../config/constants.php';
require_once __DIR__ . '/messages.php';
require_once __DIR__ . '/../../core/helpers/env.php';
require_once __DIR__ . '/../../core/auth/password.php';
require_once __DIR__ . '/../../core/http/request.php';
require_once __DIR__ . '/../../core/http/response.php';

function security_rate_limit_directory(): string
{
    $dir = __DIR__ . '/../../../storage/cache/security';

    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }

    return $dir;
}

function security_rate_limit_file(string $action, string $identifier): string
{
    $safe_action = preg_replace('/[^a-z0-9_-]+/i', '-', strtolower(trim($action))) ?: 'request';
    $safe_identifier = preg_replace('/[^a-z0-9._:-]+/i', '-', strtolower(trim($identifier))) ?: 'unknown';

    return security_rate_limit_directory() . DIRECTORY_SEPARATOR . $safe_action . '-' . md5($safe_identifier) . '.json';
}

function security_check_rate_limit(
    string $action,
    string $identifier,
    int $max_requests = 5,
    int $window_seconds = 900
): array {
    $environment = strtolower(trim((string) env('APP_ENV', 'production')));
    $rate_limit_enabled = filter_var(env('RATE_LIMIT_ENABLED', 'true'), FILTER_VALIDATE_BOOLEAN);

    if (!$rate_limit_enabled && $environment !== 'production') {
        return [
            'allowed' => true,
            'count' => 0,
            'disabled_for_local_testing' => true,
        ];
    }

    $now = time();
    $file = security_rate_limit_file($action, $identifier);
    $state = [
        'count' => 0,
        'window_started' => $now,
        'expires_at' => $now + $window_seconds,
    ];

    if (file_exists($file)) {
        $raw = @file_get_contents($file);
        if ($raw !== false && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $state = $decoded;
            }
        }
    }

    if (($state['expires_at'] ?? $now) <= $now) {
        $state = [
            'count' => 0,
            'window_started' => $now,
            'expires_at' => $now + $window_seconds,
        ];
    }

    $current_count = (int) ($state['count'] ?? 0);

    if ($current_count >= $max_requests) {
        $retry_after = max(1, (int) (($state['expires_at'] ?? $now) - $now));

        @file_put_contents($file, json_encode([
            'count' => $current_count,
            'window_started' => $state['window_started'] ?? $now,
            'expires_at' => $state['expires_at'] ?? ($now + $window_seconds),
            'last_attempt_at' => $now,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);

        return [
            'allowed' => false,
            'message' => 'Too many requests. Please try again in ' . $retry_after . ' seconds.',
            'retry_after' => $retry_after,
        ];
    }

    $state['count'] = $current_count + 1;
    $state['window_started'] = $state['window_started'] ?? $now;
    $state['expires_at'] = $now + $window_seconds;
    $state['last_attempt_at'] = $now;

    @file_put_contents($file, json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);

    return [
        'allowed' => true,
        'count' => $state['count'],
    ];
}

function security_rate_limit_tier_defaults(): array
{
    return [
        'global' => [
            'max_requests' => 200,
            'window_seconds' => 60,
        ],
        'ip' => [
            'max_requests' => 30,
            'window_seconds' => 60,
        ],
        'user' => [
            'max_requests' => 20,
            'window_seconds' => 300,
        ],
        'endpoint' => [
            'max_requests' => 50,
            'window_seconds' => 60,
        ],
        'sensitive' => [
            'max_requests' => 5,
            'window_seconds' => 900,
        ],
    ];
}

function security_check_rate_limit_tier(
    string $tier,
    string $action,
    string $identifier,
    int $max_requests = 5,
    int $window_seconds = 900,
    int $delay_seconds = 0
): array {
    $config = security_rate_limit_tier_defaults();
    $tier_config = $config[strtolower(trim($tier))] ?? [];

    $effective_max = $max_requests > 0 ? $max_requests : (int) ($tier_config['max_requests'] ?? 5);
    $effective_window = $window_seconds > 0 ? $window_seconds : (int) ($tier_config['window_seconds'] ?? 900);

    $bucket_name = strtolower(trim($tier)) !== '' ? strtolower(trim($tier)) : 'endpoint';
    $bucket_identifier = trim($identifier) !== '' ? trim($identifier) : 'unknown';
    $bucket_key = $bucket_name . ':' . preg_replace('/[^a-z0-9._:-]+/i', '-', strtolower($action)) . ':' . $bucket_identifier;

    $result = security_check_rate_limit($bucket_key, $bucket_identifier, $effective_max, $effective_window);

    if (!$result['allowed']) {
        if ($delay_seconds > 0) {
            $result['retry_after'] = max((int) ($result['retry_after'] ?? $delay_seconds), $delay_seconds);
        }

        return $result;
    }

    return $result;
}

function security_sensitive_admin_actions(): array
{
    return [
        AUTH_REASON_USER_STATUS_CHANGE,
        'user_delete',
        'company_approval',
        'company_status_change',
        'company_delete',
        'training_delete',
        'certificate_approval',
        'admin_sensitive_action',
    ];
}

function security_require_admin_reauth(?array $user, array $context = [], string $action = 'admin_sensitive_action'): void
{
    $verified = !empty($context['reauth_verified']) || !empty($context['re_authenticated']) || !empty($context['admin_reauth_verified']);
    if ($verified) {
        return;
    }

    $user_id = (int) ($user['id'] ?? $context['user_id'] ?? $context['admin_id'] ?? 0);
    if ($user_id <= 0) {
        if (function_exists('response_forbidden')) {
            response_forbidden('Sensitive admin action requires re-authentication.');
        }
        throw new RuntimeException('Sensitive admin action requires re-authentication.');
    }

    $password = trim((string) ($context['password'] ?? $context['current_password'] ?? $context['reauth_password'] ?? ''));
    if ($password === '') {
        if (function_exists('response_forbidden')) {
            response_forbidden('Sensitive admin action requires a password confirmation.');
        }
        throw new RuntimeException('Sensitive admin action requires a password confirmation.');
    }

    if (!function_exists('auth_find_user_by_id')) {
        return;
    }

    $account = auth_find_user_by_id($user_id);
    if (!is_array($account) || empty($account['password_hash'])) {
        if (function_exists('response_forbidden')) {
            response_forbidden('Sensitive admin action requires a valid session.');
        }
        throw new RuntimeException('Sensitive admin action requires a valid session.');
    }

    if (!function_exists('password_verify_value')) {
        return;
    }

    if (!password_verify_value($password, $account['password_hash'])) {
        if (function_exists('response_forbidden')) {
            response_forbidden('Re-authentication failed.');
        }
        throw new RuntimeException('Re-authentication failed.');
    }

    if (function_exists('audit_log_user_action')) {
        audit_log_user_action('admin_reauth_success', 'user', $user_id, [], ['action' => $action]);
    }
}

/*
|--------------------------------------------------------------------------
| Password Strength Policy - The Single Source Of Truth
|--------------------------------------------------------------------------
|
| This function IS the password policy. Every self-service flow that sets a
| password routes through it, so the effective rule for all of them is:
|
|   - at least 12 characters
|   - at least one lowercase letter
|   - at least one uppercase letter
|   - at least one digit
|   - at least one special (non-alphanumeric) character
|
| Callers:
|   auth_validate_register()          -> POST /api/v1/auth/register
|   auth_validate_change_password()   -> POST /api/v1/auth/change-password
|   auth_handle_reset_password()      -> POST /api/v1/auth/reset-password
|   (and the admin re-auth / user-management paths)
|
| WHY THE POLICY IS NOT LOWERED
| -----------------------------
| An earlier audit found the Profile UI describing an 8-character minimum
| while the API demanded 12. The backend rule is the intentional one and was
| deliberately KEPT: a client-side minimum is a usability hint, whereas this
| function is the only thing standing between a weak credential and the
| account. Weakening it to match a UI label would also loosen registration and
| password reset at the same time, which is a far larger blast radius than
| the profile page.
|
| The 8-character checks that still exist elsewhere are NOT a weaker policy
| path:
|
|   - auth_validate_reset_password() checks `strlen < 8`, but
|     auth_handle_reset_password() ALSO calls this function and merges the
|     results, so the effective rule on reset is the strict one above. The
|     8-character message is only ever an ADDITIONAL, still-true error.
|   - password_validate() in app/core/auth/password.php, and the admin
|     user-creation minimum, are separate 8-character caps. Neither is on a
|     student self-service path, and changing them is out of scope here.
|
| If the product genuinely wants a lower minimum, the change belongs here -
| once - and not in a single endpoint.
|
*/
function security_password_strength_errors(string $password): array
{
    $errors = [];

    if ($password === '') {
        $errors[] = app_message('password.required');
        return $errors;
    }

    if (strlen($password) < 12) {
        $errors[] = app_message('password.min_length');
    }

    if (!preg_match('/[a-z]/', $password)) {
        $errors[] = app_message('password.lowercase');
    }

    if (!preg_match('/[A-Z]/', $password)) {
        $errors[] = app_message('password.uppercase');
    }

    if (!preg_match('/\d/', $password)) {
        $errors[] = app_message('password.number');
    }

    if (!preg_match('/[^A-Za-z0-9]/', $password)) {
        $errors[] = app_message('password.special');
    }

    return $errors;
}

function security_apply_http_headers(): void
{
    if (!headers_sent()) {
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: geolocation=(), microphone=(), camera=()');
        header('X-XSS-Protection: 1; mode=block');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
        header('Expires: 0');

        $forwarded_proto = strtolower(trim((string) (request_header('X-Forwarded-Proto') ?? '')));
        $request_scheme = strtolower((string) parse_url(request_base_url(), PHP_URL_SCHEME));

        if ($request_scheme === 'https' || $forwarded_proto === 'https') {
            header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
        }
    }
}

function security_log_event(string $event, array $context = []): void
{
    if (function_exists('logger_security')) {
        logger_security($event, $context);
    }
}
