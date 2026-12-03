<?php
// One row per trailer that matches a film in box_office, with that film's box office.
// Same query as ember-dataviz/films.php, but through config.php so the password stays out of git.
// Used by the "Most-viewed trailers" chart on ember-website/analytics.html, which adds up
// each film's two most-viewed trailers.
//   api/films.php -> [{film, video_id, days, views, likes, dislikes, comments, open, dom}]
//   open = domestic gross, dom = worldwide gross
header('Content-Type: application/json; charset=utf-8');

if (!is_file(__DIR__ . '/config.php')) {
    http_response_code(503);
    echo json_encode(['error' => 'The database connection has not been configured.']);
    exit;
}

try {
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    require __DIR__ . '/config.php'; // defines $mysqli

    // Movie_trailers has one row per video per trending day (running totals, so MAX = final count).
    // A trailer belongs to a film when the film's title appears in the trailer's title; if several
    // films match, the longest title wins. Titles under 4 characters are skipped ("It", "Us").
    $trailers = "SELECT video_id,
                        MAX(title) AS title,
                        COUNT(DISTINCT trending_date) AS days,
                        MAX(views) AS views,
                        MAX(likes) AS likes,
                        MAX(dislikes) AS dislikes,
                        MAX(comment_count) AS comments
                 FROM Movie_trailers
                 WHERE title LIKE '%trailer%' OR title LIKE '%teaser%'
                 GROUP BY video_id";
    $matches = "bo.`rank` <> 'Rank'
                AND bo.`year` IN ('2017', '2018', '2019')
                AND LENGTH(bo.release_group) >= 4
                AND t.title LIKE CONCAT('%', bo.release_group, '%')";

    $sql = "SELECT bo.release_group AS film,
                   t.video_id, t.days, t.views, t.likes, t.dislikes, t.comments,
                   CAST(bo.domestic AS DECIMAL(15,0)) AS open,
                   CAST(bo.worldwide AS DECIMAL(15,0)) AS dom
            FROM ($trailers) t
            JOIN box_office bo ON $matches
            JOIN (
                SELECT t.video_id, MAX(LENGTH(bo.release_group)) AS best
                FROM ($trailers) t
                JOIN box_office bo ON $matches
                GROUP BY t.video_id
            ) m ON m.video_id = t.video_id AND LENGTH(bo.release_group) = m.best";

    $result = $mysqli->query($sql);
    $data = [];
    while ($row = $result->fetch_assoc()) {
        $data[] = $row;
    }
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
} catch (mysqli_sql_exception $error) {
    http_response_code(500);
    echo json_encode(['error' => 'The film data is temporarily unavailable.']);
}
