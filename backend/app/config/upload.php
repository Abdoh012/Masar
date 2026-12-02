<?php

/**
 * MASAR - Upload Configuration
 *
 * Authoritative upload policy, consumed by the file upload service
 * (`app/modules/files/services/file_upload_service.php`).
 *
 * `app/core/http/upload.php` is the HTTP Core upload helper layer; the
 * legacy helpers (`app/core/helpers/upload.php`, previously
 * `app/core/http/upload.php`) were removed as unreferenced duplicates.
 */

return [
    /*
    |--------------------------------------------------------------------------
    | Storage
    |--------------------------------------------------------------------------
    |
    | Defaults to `<backend>/app/storage/uploads`, which is where the live
    | upload service already stores files. Override with an ABSOLUTE path.
    |
    */

    'storage_path' => getenv('UPLOAD_STORAGE_PATH') ?: dirname(__DIR__) . '/storage/uploads',

    'public_url'   => getenv('UPLOAD_PUBLIC_URL') ?: '/storage/uploads',

    /*
    |--------------------------------------------------------------------------
    | General Limits
    |--------------------------------------------------------------------------
    */

    'max_size' => 10 * 1024 * 1024,

    'allowed_extensions' => [
        'jpg',
        'jpeg',
        'png',
        'gif',
        'webp',
        'pdf',
        'doc',
        'docx',
        'xls',
        'xlsx',
        'txt',
        'zip',
    ],

    'allowed_mimes' => [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
        'application/zip',
    ],

    /*
    |--------------------------------------------------------------------------
    | Per-type Definitions (CV / Temporary / Naming)
    |--------------------------------------------------------------------------
    */

    'cv' => [
        'directory'          => 'cvs',
        'max_size'           => 10 * 1024 * 1024,
        'allowed_extensions' => ['pdf', 'doc', 'docx'],
        'allowed_mimes'      => [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
    ],

    'temp' => [
        'directory' => 'temp',
        'max_size'  => 20 * 1024 * 1024,
    ],

    'filename' => [
        'use_original_name'    => false,
        'generate_unique_name' => true,
    ],

    /*
    |--------------------------------------------------------------------------
    | Security
    |--------------------------------------------------------------------------
    */

    'security' => [
        'blocked_extensions' => [
            'php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar',
            'cgi', 'pl', 'py', 'sh', 'exe', 'bat', 'cmd', 'com',
        ],
        'validate_mime'   => true,
        'random_filename' => true,
    ],
];
