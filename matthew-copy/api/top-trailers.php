<?php
// Top trailers by engagement for the home page spiral.
// Use the highest-view record for each eligible video, across all collection dates.
header('Content-Type: application/json; charset=utf-8');

$limit = (int)($_GET['limit'] ?? 6);
$limit = max(1, min($limit, 24));

$all = ($_GET['scope'] ?? '') === 'collection';

if (!is_file(__DIR__ . '/config.php')) {
    http_response_code(503);
    echo json_encode(['error' => 'The database connection has not been configured.']);
    exit;
}

try {
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    require __DIR__ . '/config.php';
    $mysqli->set_charset('utf8mb4');

    $sql = "SELECT t.video_id, t.title, t.channel_title, t.views, t.likes, t.comment_count,
                   t.trending_date,
                   (t.likes + t.comment_count) / NULLIF(t.views, 0) AS engagement
            FROM `Movie_trailers` t
            JOIN (SELECT video_id, MAX(views) AS views
                  FROM `Movie_trailers` GROUP BY video_id) latest
              ON latest.video_id = t.video_id AND latest.views = t.views
            WHERE t.video_id NOT IN ('9oFP-pOMNwE', 'PGWBA_OzCE4') /* holiday ad and commentary video */
            ORDER BY engagement DESC, t.views DESC, t.video_id ASC, t.likes DESC,
                     t.comment_count DESC, t.trending_date ASC, t.title ASC";

    $statement = $mysqli->prepare($sql);
    $statement->execute();
    $result = $statement->get_result();

    $data = [];
    $seen = [];
    while (($row = $result->fetch_assoc()) && ($all || count($data) < $limit)) {
        if (isset($seen[$row['video_id']])) continue;
        $seen[$row['video_id']] = true;
        $data[] = $row;
    }
    $statement->close();
    header('X-Ember-Ranking: trailer-collection-v2');
    echo json_encode($data, JSON_INVALID_UTF8_SUBSTITUTE);
} catch (mysqli_sql_exception $error) {
    http_response_code(500);
    echo json_encode(['error' => 'Top trailers are temporarily unavailable.']);
}
