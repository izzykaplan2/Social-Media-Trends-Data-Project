<?php header("Access-Control-Allow-Origin: *");

ob_start();


// create connection to database
$host = "webdev.iyaserver.com";
$userid = "mfcarlin_group2_users";
$userpw = "YOUR_PASSWORD_HERE";   // real password stays on the server only (this repo is public)
$db = "mfcarlin_youtubetrending";

// create db connection
$mysql = new mysqli(
    $host,
    $userid,
    $userpw,
    $db
);

// Set character encoding
$mysql->set_charset("utf8mb4");

// database query
// Claim 3: each movie's actual box office vs. the box office its trailer views predicted.
// "expected" comes from the trend line LN(box office) = intercept + slope * LN(trailer views).
// 2x+ expected = Sleeper hit, half or less = Overhyped.
$sql = "SELECT
    h.film,
    h.year,
    h.genre,
    h.trailer_views,
    h.worldwide,
    ROUND(EXP(t.intercept + t.slope * LN(h.trailer_views))) AS expected,
    ROUND(h.worldwide / EXP(t.intercept + t.slope * LN(h.trailer_views)), 2) AS vs_expected,
    CASE
        WHEN h.worldwide / EXP(t.intercept + t.slope * LN(h.trailer_views)) >= 2 THEN 'Sleeper hit'
        WHEN h.worldwide / EXP(t.intercept + t.slope * LN(h.trailer_views)) <= 0.5 THEN 'Overhyped'
        ELSE 'As expected'
    END AS verdict

FROM (
    SELECT
        b.title AS film,
        b.year,
        b.primary_genre AS genre,
        SUM(m.views) AS trailer_views,
        SUM(m.likes) AS trailer_likes,
        SUM(m.comment_count) AS trailer_comments,
        b.worldwide_usd AS worldwide
    FROM trailer_match m
    JOIN box_office_2000_2024 b ON b.movie_id = m.movie_id
    WHERE b.worldwide_usd > 0
    GROUP BY b.movie_id, b.title, b.year, b.primary_genre, b.worldwide_usd
    HAVING SUM(m.views) > 0
) h

CROSS JOIN (
    SELECT
        slope,
        avg_y - slope * avg_x AS intercept
    FROM (
        SELECT
            AVG(LN(trailer_views)) AS avg_x,
            AVG(LN(worldwide)) AS avg_y,
            (AVG(LN(trailer_views) * LN(worldwide)) - AVG(LN(trailer_views)) * AVG(LN(worldwide)))
                / VAR_POP(LN(trailer_views)) AS slope
        FROM (
    SELECT
        b.title AS film,
        b.year,
        b.primary_genre AS genre,
        SUM(m.views) AS trailer_views,
        SUM(m.likes) AS trailer_likes,
        SUM(m.comment_count) AS trailer_comments,
        b.worldwide_usd AS worldwide
    FROM trailer_match m
    JOIN box_office_2000_2024 b ON b.movie_id = m.movie_id
    WHERE b.worldwide_usd > 0
    GROUP BY b.movie_id, b.title, b.year, b.primary_genre, b.worldwide_usd
    HAVING SUM(m.views) > 0
        ) mv
    ) s
) t

ORDER BY vs_expected DESC;";

// submit query to db, receive as $results
$results = $mysql->query($sql);

if (!$results) {
    echo "SQL error: " . $mysql->error . " running query <hr>" . $sql . "<hr>";
    exit();
}

// loop through results one row at a time
while ($currentrow = $results->fetch_assoc()) {
    $json_array[] = $currentrow;
}

// convert json variable into json format with options
$json_array = json_encode(
    $json_array,
    JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
);

// output json to page/caller
echo $json_array;

$mysql->close();

ob_end_flush();

?>
