<?php
/**
 * Przykładowy plik konfiguracyjny
 * Skopiuj ten plik jako config.php i uzupełnij własnymi danymi
 */

return [
    'database' => [
        'host' => 'twoj_host',
        'port' => '5432',
        'dbname' => 'twoja_baza',
        'user' => 'twoj_uzytkownik',
        'password' => 'twoje_haslo'
    ],
    'security' => [
        'rate_limit' => 100, // Maksymalna liczba zapytań na minutę
        'allowed_origins' => ['*'] // Dla produkcji zmień na konkretne domeny
    ]
];
