<?php
// Copy this file to boxoffice-config.php on the PHP server and fill in the password.
// boxoffice-config.php is gitignored so the password never lands in this public repo.
$boxoffice = new mysqli('localhost', 'ikaplan', 'YOUR_PASSWORD_HERE', 'ikaplan_boxoffice');
if ($boxoffice->connect_error) {
    http_response_code(500);
    echo json_encode(['error' => 'Box office DB connection failed']);
    exit;
}
$boxoffice->set_charset('utf8mb4');
