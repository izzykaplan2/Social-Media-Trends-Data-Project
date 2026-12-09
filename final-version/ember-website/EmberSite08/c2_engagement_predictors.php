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
// Claim 2: how strongly each trailer metric tracks box office (correlation r).
// Total reach (views, likes, comments) vs. engagement per view (likes/views, comments/views).
// Counts and box office are on a log scale.
$sql = "SELECT
    COUNT(*) AS movies,
    ROUND((AVG(LN(trailer_views) * LN(worldwide)) - AVG(LN(trailer_views)) * AVG(LN(worldwide))) / (STDDEV_POP(LN(trailer_views)) * STDDEV_POP(LN(worldwide))), 2) AS r_views,
    ROUND((AVG(LN(GREATEST(trailer_likes, 1)) * LN(worldwide)) - AVG(LN(GREATEST(trailer_likes, 1))) * AVG(LN(worldwide))) / (STDDEV_POP(LN(GREATEST(trailer_likes, 1))) * STDDEV_POP(LN(worldwide))), 2) AS r_likes,
    ROUND((AVG(LN(GREATEST(trailer_comments, 1)) * LN(worldwide)) - AVG(LN(GREATEST(trailer_comments, 1))) * AVG(LN(worldwide))) / (STDDEV_POP(LN(GREATEST(trailer_comments, 1))) * STDDEV_POP(LN(worldwide))), 2) AS r_comments,
    ROUND((AVG((trailer_likes / trailer_views) * LN(worldwide)) - AVG((trailer_likes / trailer_views)) * AVG(LN(worldwide))) / (STDDEV_POP((trailer_likes / trailer_views)) * STDDEV_POP(LN(worldwide))), 2) AS r_likes_per_view,
    ROUND((AVG((trailer_comments / trailer_views) * LN(worldwide)) - AVG((trailer_comments / trailer_views)) * AVG(LN(worldwide))) / (STDDEV_POP((trailer_comments / trailer_views)) * STDDEV_POP(LN(worldwide))), 2) AS r_comments_per_view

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
) h;";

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
