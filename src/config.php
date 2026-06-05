<?php

return [
    'db_driver' => 'mysql',

    // InfinityFree MySQL details.
    'db_host' => 'sql204.infinityfree.com',
    'db_port' => 3306,
    'db_name' => 'if0_41664886_DB',
    'db_user' => 'if0_41664886',
    'db_pass' => 'carequest123',

    'allowed_origins' => [
        'https://carequest-api.gt.tc',
        'http://localhost:5500',
        'http://127.0.0.1:5500',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'null',
    ],

    'allowed_origin' => '*',
    'session_samesite' => 'Lax',
];
