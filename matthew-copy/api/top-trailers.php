<?php
// Top trailers by engagement for the home page spiral.
// Engagement = (likes + comments) / views, using each video's latest (highest-view) snapshot.
// Only trailers with at least 1M views count, so tiny uploads with a few likes don't top the list.
header('Content-Type: application/json; charset=utf-8');

$limit = (int)($_GET['limit'] ?? 6);
$limit = max(1, min($limit, 24));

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
                   (t.likes + t.comment_count) / t.views AS engagement
            FROM `Movie_trailers` t
            JOIN (SELECT video_id, MAX(views) AS views
                  FROM `Movie_trailers` GROUP BY video_id) latest
              ON latest.video_id = t.video_id AND latest.views = t.views
            WHERE t.views >= 1000000
            ORDER BY engagement DESC
            LIMIT ?";

    $statement = $mysqli->prepare($sql);
    // Ask for extra rows: a video can repeat when two snapshots share the same view count.
    $fetch = $limit * 3;
    $statement->bind_param('i', $fetch);
    $statement->execute();
    $result = $statement->get_result();

    $data = [];
    $seen = [];
    while (($row = $result->fetch_assoc()) && count($data) < $limit) {
        if (isset($seen[$row['video_id']])) continue;
        $seen[$row['video_id']] = true;
        $data[] = $row;
    }
    $statement->close();
    echo json_encode($data, JSON_INVALID_UTF8_SUBSTITUTE);
} catch (mysqli_sql_exception $error) {
    http_response_code(500);
    echo json_encode(['error' => 'Top trailers are temporarily unavailable.']);
}
