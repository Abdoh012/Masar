<?php

require_once __DIR__ . '/../core/database/query.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../core/helpers/env.php';
require_once __DIR__ . '/../core/http/request.php';
require_once __DIR__ . '/../core/http/response.php';

/**
 * MASAR JWT Service
 *
 * Lightweight HMAC-SHA256 JWT implementation for API authentication.
 *
 * Recommended upgrade path for production infrastructure:
 * - move to asymmetric RS256 keys
 * - rotate signing keys with key IDs
 * - separate access/refresh token issuance with strict TTLs
 */

function jwt_config(): array
{
    $access_ttl = (int) env('JWT_ACCESS_TTL', 3600);
    $refresh_ttl = (int) env('JWT_REFRESH_TTL', 2592000);

    return [
        'secret' => (string) env('JWT_SECRET', 'change_this_to_a_long_random_secret'),
        'algorithm' => strtoupper(trim((string) env('JWT_ALGORITHM', 'HS256'))),
        'access_ttl' => max(1, $access_ttl),
        'refresh_ttl' => max(1, $refresh_ttl),
    ];
}

function jwt_access_ttl(): int
{
    return (int) jwt_config()['access_ttl'];
}

function jwt_refresh_ttl(): int
{
    return (int) jwt_config()['refresh_ttl'];
}

function jwt_now_datetime(): string
{
    return gmdate('Y-m-d H:i:s');
}

function jwt_hash_token(string $token): string
{
    return hash('sha256', $token);
}

function jwt_base64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function jwt_base64url_decode(string $data): string
{
    $padding = strlen($data) % 4;
    if ($padding > 0) {
        $data .= str_repeat('=', 4 - $padding);
    }

    return base64_decode(strtr($data, '-_', '+/'), true) ?: '';
}

function jwt_sign(string $header_json, string $payload_json, string $secret, string $algorithm = 'HS256'): string
{
    $alg = strtoupper($algorithm);

    if (!in_array($alg, ['HS256', 'HS384', 'HS512'], true)) {
        throw new RuntimeException('Unsupported JWT signing algorithm.');
    }

    $data = jwt_base64url_encode($header_json) . '.' . jwt_base64url_encode($payload_json);
    $hash = hash_hmac(strtolower(str_replace('HS', 'sha', $alg)), $data, $secret, true);

    return $data . '.' . jwt_base64url_encode($hash);
}

function jwt_verify(string $token, string $secret, string $algorithm = 'HS256'): array|false
{
    $parts = explode('.', trim($token));

    if (count($parts) !== 3) {
        return false;
    }

    [$header_b64, $payload_b64, $signature_b64] = $parts;
    $expected_signature = jwt_base64url_encode(hash_hmac(
        strtolower(str_replace('HS', 'sha', strtoupper($algorithm))),
        $header_b64 . '.' . $payload_b64,
        $secret,
        true
    ));

    if (!hash_equals($expected_signature, $signature_b64)) {
        return false;
    }

    $header = json_decode(jwt_base64url_decode($header_b64), true);
    $payload = json_decode(jwt_base64url_decode($payload_b64), true);

    if (!is_array($header) || !is_array($payload)) {
        return false;
    }

    if (($header['alg'] ?? null) !== strtoupper($algorithm)) {
        return false;
    }

    if (($payload['exp'] ?? 0) < time()) {
        return false;
    }

    return $payload;
}

function jwt_issue_token(array $user, int $ttl, string $token_type = 'access'): string
{
    $config = jwt_config();
    $secret = $config['secret'];
    $now = time();
    $payload = [
        'sub' => (int) ($user['id'] ?? 0),
        'role' => $user['role'] ?? null,
        'type' => $token_type,
        'iat' => $now,
        'exp' => $now + max(1, $ttl),
        'jti' => bin2hex(random_bytes(16)),
    ];

    $header = [
        'alg' => $config['algorithm'],
        'typ' => 'JWT',
    ];

    return jwt_sign(
        json_encode($header, JSON_UNESCAPED_SLASHES),
        json_encode($payload, JSON_UNESCAPED_SLASHES),
        $secret,
        $config['algorithm']
    );
}

function jwt_issue_access_token(array $user): string
{
    return jwt_issue_token($user, jwt_access_ttl(), 'access');
}

function jwt_store_refresh_token(array $user, string $token, int $ttl_seconds): void
{
    $user_id = (int) ($user['id'] ?? 0);
    if ($user_id <= 0 || trim($token) === '') {
        return;
    }

    $hash = jwt_hash_token($token);
    $expires_at = gmdate('Y-m-d H:i:s', time() + max(1, $ttl_seconds));
    $now = jwt_now_datetime();

    /*
     * Preserve existing behavior: issuing a fresh refresh token (e.g. on login)
     * invalidates the user's other active refresh sessions. We revoke (rather
     * than delete) so records remain for audit/reuse detection, and we only
     * touch sessions that are still active and not expired.
     */
    db_execute(
        'UPDATE refresh_tokens
            SET revoked_at = :revoked_at
          WHERE user_id = :user_id
            AND revoked_at IS NULL
            AND expires_at > :active_now',
        [
            'revoked_at' => $now,
            'user_id' => $user_id,
            'active_now' => $now,
        ]
    );

    db_execute(
        'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at)
         VALUES (:user_id, :token_hash, :expires_at, :created_at)',
        [
            'user_id' => $user_id,
            'token_hash' => $hash,
            'expires_at' => $expires_at,
            'created_at' => $now,
        ]
    );
}

function jwt_issue_refresh_token(array $user): string
{
    $token = jwt_issue_token($user, jwt_refresh_ttl(), 'refresh');
    jwt_store_refresh_token($user, $token, jwt_refresh_ttl());

    return $token;
}

function jwt_persist_refresh_token(array $user, string $token, int $ttl_seconds): void
{
    $user_id = (int) ($user['id'] ?? 0);
    if ($user_id <= 0 || trim($token) === '') {
        return;
    }

    $hash = jwt_hash_token($token);
    $expires_at = gmdate('Y-m-d H:i:s', time() + max(1, $ttl_seconds));
    $now = jwt_now_datetime();

    db_execute(
        'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at)
         VALUES (:user_id, :token_hash, :expires_at, :created_at)',
        [
            'user_id' => $user_id,
            'token_hash' => $hash,
            'expires_at' => $expires_at,
            'created_at' => $now,
        ]
    );
}

function jwt_revoke_all_refresh_tokens_for_user(int $user_id): int
{
    $statement = db_execute(
        'UPDATE refresh_tokens SET revoked_at = :revoked_at WHERE user_id = :user_id AND revoked_at IS NULL',
        [
            'revoked_at' => jwt_now_datetime(),
            'user_id' => $user_id,
        ]
    );

    return db_row_count($statement);
}

function jwt_rotate_refresh_token(array $user, string $old_token): string
{
    $old_hash = jwt_hash_token($old_token);
    $existing = db_fetch_one(
        'SELECT id, user_id, revoked_at, expires_at FROM refresh_tokens WHERE token_hash = :token_hash LIMIT 1',
        ['token_hash' => $old_hash]
    );

    if (is_array($existing) && empty($existing['revoked_at'])) {
        db_execute(
            'UPDATE refresh_tokens SET revoked_at = :revoked_at WHERE token_hash = :token_hash AND revoked_at IS NULL',
            [
                'revoked_at' => jwt_now_datetime(),
                'token_hash' => $old_hash,
            ]
        );
    }

    $new_token = jwt_issue_refresh_token($user);

    return $new_token;
}

/**
 * Validate and atomically rotate a refresh token.
 *
 * The presented token is locked, verified against the stored hash record
 * (existence, expiry, revocation, user binding and user eligibility), revoked,
 * and replaced with a newly issued refresh token in a single transaction.
 *
 * Returns:
 * - ['ok' => true,  'user' => array, 'access_token' => string, 'refresh_token' => string]
 * - ['ok' => false, 'reason' => string] where reason is one of:
 *     invalid|expired|revoked|reused|not_found|user_mismatch|user_ineligible
 */
function jwt_rotate_refresh_token_atomic(string $token): array
{
    $config = jwt_config();
    $payload = jwt_verify($token, $config['secret'], $config['algorithm']);

    if ($payload === false) {
        return ['ok' => false, 'reason' => 'invalid'];
    }

    if (($payload['type'] ?? null) !== 'refresh') {
        return ['ok' => false, 'reason' => 'invalid'];
    }

    $hash = jwt_hash_token($token);
    $now_epoch = time();
    $now_dt = gmdate('Y-m-d H:i:s', $now_epoch);

    return db_transaction(static function (PDO $db) use ($hash, $payload, $now_epoch, $now_dt): array {
        $statement = db_execute(
            'SELECT id, user_id, token_hash, revoked_at, expires_at
               FROM refresh_tokens
              WHERE token_hash = :token_hash
              LIMIT 1
              FOR UPDATE',
            ['token_hash' => $hash]
        );
        $record = $statement->fetch();

        if ($record === false) {
            return ['ok' => false, 'reason' => 'not_found'];
        }

        $user_id = (int) ($record['user_id'] ?? 0);
        $payload_user_id = (int) ($payload['sub'] ?? 0);

        if ($user_id <= 0 || $payload_user_id <= 0 || $user_id !== $payload_user_id) {
            return ['ok' => false, 'reason' => AUTH_REASON_USER_MISMATCH];
        }

        if (!empty($record['revoked_at'])) {
            /*
             * Reuse detection: a previously rotated/revoked refresh token was
             * presented again. Contain by revoking all active refresh sessions
             * for this user, then reject.
             */
            $revoke_stmt = $db->prepare(
                'UPDATE refresh_tokens
                    SET revoked_at = :revoked_at
                  WHERE user_id = :user_id
                    AND revoked_at IS NULL'
            );
            $revoke_stmt->execute([
                'revoked_at' => $now_dt,
                'user_id' => $user_id,
            ]);

            return ['ok' => false, 'reason' => 'reused'];
        }

        $expires_at = (string) ($record['expires_at'] ?? '');
        if ($expires_at !== '' && strtotime($expires_at . ' UTC') <= $now_epoch) {
            return ['ok' => false, 'reason' => 'expired'];
        }

        if (($payload['exp'] ?? 0) < $now_epoch) {
            return ['ok' => false, 'reason' => 'expired'];
        }

        $user_stmt = db_execute(
            'SELECT id, email, role, status, email_verified_at, created_at, updated_at, last_login_at
               FROM users
              WHERE id = :id
              LIMIT 1',
            ['id' => $user_id]
        );
        $user = $user_stmt->fetch();

        if ($user === false) {
            return ['ok' => false, 'reason' => AUTH_REASON_USER_INELIGIBLE];
        }

        $status = $user['status'] ?? null;
        $active = function_exists('user_status_allows_login')
            ? user_status_allows_login($status)
            : ($status === USER_STATUS_ACTIVE);

        if (!$active) {
            // Revoke the presented token so an inactive account cannot keep rotating.
            $revoke_stmt = $db->prepare(
                'UPDATE refresh_tokens
                    SET revoked_at = :revoked_at
                  WHERE id = :id
                    AND revoked_at IS NULL'
            );
            $revoke_stmt->execute([
                'revoked_at' => $now_dt,
                'id' => (int) $record['id'],
            ]);

            return ['ok' => false, 'reason' => AUTH_REASON_USER_INELIGIBLE];
        }

        $revoke_stmt = $db->prepare(
            'UPDATE refresh_tokens
                SET revoked_at = :revoked_at
              WHERE id = :id
                AND revoked_at IS NULL'
        );
        $revoke_stmt->execute([
            'revoked_at' => $now_dt,
            'id' => (int) $record['id'],
        ]);

        $access_token = jwt_issue_access_token($user);
        $refresh_token = jwt_issue_token($user, jwt_refresh_ttl(), 'refresh');
        $refresh_hash = jwt_hash_token($refresh_token);
        $refresh_expires_at = gmdate('Y-m-d H:i:s', $now_epoch + jwt_refresh_ttl());

        $insert_stmt = db_execute(
            'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at)
             VALUES (:user_id, :token_hash, :expires_at, :created_at)',
            [
                'user_id' => $user_id,
                'token_hash' => $refresh_hash,
                'expires_at' => $refresh_expires_at,
                'created_at' => $now_dt,
            ]
        );

        return [
            'ok' => true,
            'user' => $user,
            'access_token' => $access_token,
            'refresh_token' => $refresh_token,
        ];
    });
}

function jwt_validate_access_token(string $token): array|false
{
    $config = jwt_config();
    $payload = jwt_verify($token, $config['secret'], $config['algorithm']);

    if ($payload === false) {
        return false;
    }

    if (($payload['type'] ?? null) !== 'access') {
        return false;
    }

    $hash = jwt_hash_token($token);
    $record = db_fetch_one(
        'SELECT revoked_at FROM refresh_tokens WHERE token_hash = :token_hash LIMIT 1',
        ['token_hash' => $hash]
    );

    if (is_array($record) && !empty($record['revoked_at'])) {
        return false;
    }

    return $payload;
}

function jwt_revoke_access_token(string $access_token): void
{
    if (!is_string($access_token) || trim($access_token) === '') {
        return;
    }

    $config = jwt_config();
    $payload = jwt_verify($access_token, $config['secret'], $config['algorithm']);

    if ($payload === false || ($payload['type'] ?? null) !== 'access') {
        return;
    }

    $hash = jwt_hash_token($access_token);
    $expires_at = gmdate('Y-m-d H:i:s', (int) ($payload['exp'] ?? (time() + 3600)));
    $now = jwt_now_datetime();

    db_execute(
        'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, created_at, revoked_at)
         VALUES (:user_id, :token_hash, :expires_at, :created_at, :revoked_at)
         ON DUPLICATE KEY UPDATE revoked_at = COALESCE(revoked_at, VALUES(revoked_at))',
        [
            'user_id' => (int) ($payload['sub'] ?? 0),
            'token_hash' => $hash,
            'expires_at' => $expires_at,
            'created_at' => $now,
            'revoked_at' => $now,
        ]
    );
}

function jwt_validate_refresh_token(string $token): array|false
{
    $config = jwt_config();
    $payload = jwt_verify($token, $config['secret'], $config['algorithm']);

    if ($payload === false) {
        return false;
    }

    if (($payload['type'] ?? null) !== 'refresh') {
        return false;
    }

    $hash = jwt_hash_token($token);
    $record = db_fetch_one(
        'SELECT id, user_id, revoked_at, expires_at FROM refresh_tokens WHERE token_hash = :token_hash LIMIT 1',
        ['token_hash' => $hash]
    );

    if (!is_array($record)) {
        return false;
    }

    if (!empty($record['revoked_at'])) {
        return false;
    }

    $expires_at = (string) ($record['expires_at'] ?? '');
    if ($expires_at !== '' && strtotime($expires_at . ' UTC') <= time()) {
        return false;
    }

    $payload_user_id = (int) ($payload['sub'] ?? 0);
    $record_user_id = (int) ($record['user_id'] ?? 0);
    if ($payload_user_id <= 0 || $record_user_id <= 0 || $payload_user_id !== $record_user_id) {
        return false;
    }

    return $payload;
}

function jwt_revoke_refresh_token_record(string $token): bool
{
    $hash = jwt_hash_token($token);
    $statement = db_execute(
        'UPDATE refresh_tokens SET revoked_at = :revoked_at WHERE token_hash = :token_hash AND revoked_at IS NULL',
        [
            'revoked_at' => jwt_now_datetime(),
            'token_hash' => $hash,
        ]
    );

    return db_row_count($statement) > 0;
}

function jwt_mark_refresh_token_reused(string $token): bool
{
    return jwt_revoke_refresh_token_record($token);
}

function jwt_delete_expired_tokens(): int
{
    $statement = db_execute(
        'DELETE FROM refresh_tokens WHERE expires_at <= :now',
        ['now' => jwt_now_datetime()]
    );

    return db_row_count($statement);
}

function jwt_current_bearer_token(): ?string
{
    return request_bearer_token();
}

function jwt_require_user(): ?array
{
    $token = jwt_current_bearer_token();

    if (!is_string($token) || $token === '') {
        return null;
    }

    $payload = jwt_validate_access_token($token);

    if ($payload === false) {
        return null;
    }

    $user_id = (int) ($payload['sub'] ?? 0);
    if ($user_id <= 0) {
        return null;
    }

    $user = auth_find_user_by_id($user_id);
    if ($user === false || ($user['status'] ?? null) !== USER_STATUS_ACTIVE) {
        return null;
    }

    return $user;
}

function jwt_refresh_cookie_path(): string
{
    $base_path = rtrim((string) parse_url((string) env('APP_URL', 'http://localhost'), PHP_URL_PATH), '/');
    return $base_path . '/api/v1/auth';
}

function jwt_refresh_cookie_secure(): bool
{
    global $app_config;

    return (bool) ($app_config['auth']['cookie_secure'] ?? filter_var(env('SECURE_COOKIES', false), FILTER_VALIDATE_BOOLEAN));
}

function jwt_set_refresh_cookie(string $token, int $ttl_seconds = 2592000): void
{
    response_set_cookie(
        'refresh_token',
        $token,
        time() + $ttl_seconds,
        jwt_refresh_cookie_path(),
        '',
        jwt_refresh_cookie_secure(),
        true,
        'Lax'
    );
}

function jwt_clear_refresh_cookie(): void
{
    response_delete_cookie(
        'refresh_token',
        jwt_refresh_cookie_path(),
        '',
        jwt_refresh_cookie_secure(),
        true,
        'Lax'
    );
}

