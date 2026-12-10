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
// Data page: YouTube trending trailers 2017-18. Top 100 trailers by peak views
// (one row per video; a video trends on several days, so we keep its highest numbers).
$sql = "SELECT
    video_id,
    MAX(title) AS trailer_title,
    MAX(channel_title) AS channel,
    MAX(CAST(views AS UNSIGNED)) AS views,
    MAX(CAST(likes AS UNSIGNED)) AS likes,
    MAX(CAST(comment_count AS UNSIGNED)) AS comments

FROM Youtube_trending_dataset2USvideos

WHERE LOWER(title) LIKE '%trailer%'
   OR LOWER(title) LIKE '%teaser%'

GROUP BY video_id

ORDER BY views DESC

LIMIT 100;";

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
