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
// Homepage "Full ranking" table: every trailer in the YouTube trending data (2017-18), one row per video.
// A video trends on several days, so:
//   views/likes/comments = its highest numbers
//   days                 = how many days it was on the trending list
//   gain                 = views added while trending (last day's views minus first day's views)
//   first_trended        = first day it appeared (trending_date is stored as yy.dd.mm text)
$sql = "SELECT
    video_id,
    MAX(title) AS title,
    MAX(channel_title) AS channel_title,
    MAX(CAST(views AS UNSIGNED)) AS views,
    MAX(CAST(likes AS UNSIGNED)) AS likes,
    MAX(CAST(comment_count AS UNSIGNED)) AS comment_count,
    COUNT(DISTINCT trending_date) AS days,
    MAX(CAST(views AS UNSIGNED)) - MIN(CAST(views AS UNSIGNED)) AS gain,
    MIN(STR_TO_DATE(trending_date, '%y.%d.%m')) AS first_trended

FROM Youtube_trending_dataset2USvideos

WHERE LOWER(title) LIKE '%trailer%'
   OR LOWER(title) LIKE '%teaser%'

GROUP BY video_id

ORDER BY views DESC;";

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
