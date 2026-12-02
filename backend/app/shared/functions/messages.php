<?php

/**
 * MASAR - Central Message Catalogue
 *
 * Domain-grouped lookup over the fixed message constants declared in
 * `app/config/constants.php`. The constants are the authoritative source of
 * the exact message texts; this helper resolves grouped keys such as
 * `auth.authentication_required` or `password.min_length` for callers that
 * prefer domain-qualified names over flat constants.
 *
 * Unknown keys fall back to the general error message so a missing catalogue
 * entry can never leak a PHP notice into an API response.
 */

function app_messages(): array
{
    return [
        'general' => [
            'error' => MSG_GENERAL_ERROR,
            'validation_failed' => MSG_GENERAL_VALIDATION_FAILED,
            'created_successfully' => MSG_GENERAL_CREATED_SUCCESSFULLY,
        ],
        'auth' => [
            'authentication_required' => MSG_AUTH_AUTHENTICATION_REQUIRED,
            'invalid_credentials' => MSG_AUTH_INVALID_CREDENTIALS,
            'invalid_email_or_password' => MSG_AUTH_INVALID_EMAIL_OR_PASSWORD,
            'permission_denied' => MSG_AUTH_PERMISSION_DENIED,
            'refresh_token_required' => MSG_AUTH_REFRESH_TOKEN_REQUIRED,
            'refresh_token_invalid' => MSG_AUTH_REFRESH_TOKEN_INVALID,
            'refresh_token_reused' => MSG_AUTH_REFRESH_TOKEN_REUSED,
            'access_token_invalid' => MSG_AUTH_ACCESS_TOKEN_INVALID,
            'csrf_failed' => MSG_AUTH_CSRF_FAILED,
        ],
        'password' => [
            'required' => MSG_PASSWORD_REQUIRED,
            'min_length' => MSG_PASSWORD_MIN_LENGTH,
            'lowercase' => MSG_PASSWORD_LOWERCASE,
            'uppercase' => MSG_PASSWORD_UPPERCASE,
            'number' => MSG_PASSWORD_NUMBER,
            'special' => MSG_PASSWORD_SPECIAL,
        ],
    ];
}

function app_message(string $key, string $fallback = MSG_GENERAL_ERROR): string
{
    $messages = app_messages();
    $segments = explode('.', $key);
    $value = $messages;

    foreach ($segments as $segment) {
        if (!is_array($value) || !array_key_exists($segment, $value)) {
            return $fallback;
        }

        $value = $value[$segment];
    }

    if (is_string($value) && $value !== '') {
        return $value;
    }

    return $fallback;
}
