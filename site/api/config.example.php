<?php
declare(strict_types=1);

if (realpath(__FILE__) === realpath($_SERVER['SCRIPT_FILENAME'] ?? '')) {
    http_response_code(403);
    exit('Forbidden');
}

return [
    'db_host' => '127.0.0.1',
    'db_port' => 3306,
    'db_name' => '47_101_178_25',
    'db_user' => '47_101_178_25',
    'db_pass' => 'REPLACE_WITH_REAL_PASSWORD',
    'cookie_name' => 'arcade_sid',
    'session_ttl' => 60 * 60 * 24 * 30, // 30 days
];
