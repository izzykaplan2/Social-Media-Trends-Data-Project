<?php
// Box office totals matching a title, from the Kaggle "Enhanced Box Office Data (2000-2024)" table.
//   api/boxoffice.php?search=Rampage -> [{title, year, worldwide, domestic, domestic_pct, foreign}]
// Used by the homepage search (ember-website/index.html), next to search-trailers.php.
header('Content-Type: application/json; charset=utf-8');

// CHANGE THIS if the box office table in mfcarlin_youtubetrending has a different name.
const BOXOFFICE_TABLE = 'box_office';

$search = $_GET['search'] ?? '';

if (!is_string($search) || strlen($search) > 500) {
    http_response_code(400);
    echo json_encode(['error' => 'Enter a search of 500 bytes or fewer.']);
    exit;
}

$search = trim($search);

if ($search === '') {
    echo '[]';
    exit;
}

if (!is_file(__DIR__ . '/boxoffice-config.php')) {
    http_response_code(503);
    echo json_encode(['error' => 'The box office database connection has not been configured.']);
    exit;
}

try {
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    require __DIR__ . '/boxoffice-config.php'; // defines $boxoffice

    // Columns are text (see the CREATE TABLE in api/README.md), so gross is cast to a number to sort.
    // The rank <> 'Rank' check skips the CSV header row if it was imported as data.
    // LOCATE finds the search text anywhere in a title; the input stays out of the SQL.
    $sql = 'SELECT release_group AS title, `year`,
                   worldwide, domestic, domestic_pct, foreign_gross AS `foreign`
            FROM `' . BOXOFFICE_TABLE . '`
            WHERE `rank` <> \'Rank\'
              AND LOCATE(?, release_group) > 0
            ORDER BY CAST(worldwide AS DECIMAL(15,1)) DESC
            LIMIT 10';

    $statement = $boxoffice->prepare($sql);
    $statement->bind_param('s', $search);
    $statement->execute();
    $result = $statement->get_result();

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $data[] = $row;
    }

    $statement->close();
    echo json_encode($data, JSON_INVALID_UTF8_SUBSTITUTE);
} catch (mysqli_sql_exception $error) {
    http_response_code(500);
    echo json_encode(['error' => 'Box office query failed: ' . $error->getMessage()]);
}
