<?php

return [
    'driver'         => getenv('MAIL_DRIVER') ?: 'smtp',
    'host'           => getenv('MAIL_HOST') ?: 'smtp.gmail.com',
    'port'           => getenv('MAIL_PORT') ?: 587,
    'encryption'     => getenv('MAIL_ENCRYPTION') ?: 'tls',
    'username'       => getenv('MAIL_USERNAME') ?: '',
    'password'       => getenv('MAIL_PASSWORD') ?: '',
    'from'           => [
        'address' => getenv('MAIL_FROM_ADDRESS') ?: (getenv('MAIL_USERNAME') ?: 'no-reply@masar.local'),
        'name'    => getenv('MAIL_FROM_NAME') ?: 'MASAR',
    ],
    'reply_to'       => [
        'address' => getenv('MAIL_REPLY_TO_ADDRESS') ?: (getenv('MAIL_FROM_ADDRESS') ?: (getenv('MAIL_USERNAME') ?: 'no-reply@masar.local')),
        'name'    => getenv('MAIL_REPLY_TO_NAME') ?: (getenv('MAIL_FROM_NAME') ?: 'MASAR'),
    ],
];
