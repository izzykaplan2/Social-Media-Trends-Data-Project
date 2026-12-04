<?php
// Box office gross for the films behind the 10 most-viewed trailers on the Analytics page.
//   api/topten-boxoffice.php -> [{film, year, worldwide, domestic, foreign_gross}]
// The trailer titles don't match film titles exactly (e.g. "Deadpool's Wet on Wet Teaser"
// is Deadpool 2), so the films are listed by name. Non-films in the top 10 (a music video,
// a TV series) have no box office and are left out.
header('Content-Type: application/json; charset=utf-8');

require __DIR__ . '/config.php'; // defines $mysqli

$sql = "SELECT release_group AS film,
               `year`,
               CAST(worldwide AS DECIMAL(15,1))     AS worldwide,
               CAST(domestic AS DECIMAL(15,1))      AS domestic,
               CAST(foreign_gross AS DECIMAL(15,1)) AS foreign_gross
        FROM box_office
        WHERE release_group IN ('Rampage', 'Deadpool 2', 'Incredibles 2', 'A Quiet Place',
                                'The Greatest Showman', 'Game Night', 'F the Prom',
                                'Batman: Gotham by Gaslight')
          AND `year` IN ('2017', '2018')
        ORDER BY CAST(worldwide AS DECIMAL(15,1)) DESC";

$result = $mysqli->query($sql);
if (!$result) {
    http_response_code(500);
    echo json_encode(['error' => 'The box office query failed.']);
    exit;
}

$rows = [];
while ($row = $result->fetch_assoc()) {
    $rows[] = $row;
}
echo json_encode($rows);
