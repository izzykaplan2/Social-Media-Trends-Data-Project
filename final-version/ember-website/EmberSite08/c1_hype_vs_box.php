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
// Claim 1: one row per movie, total trailer views vs. worldwide box office
// (trailer_match links each trending trailer to its movie in box_office_2000_2024)
$sql = "SELECT
    b.title AS film,
    b.year,
    b.primary_genre AS genre,
    SUM(m.views) AS trailer_views,
    b.worldwide_usd AS worldwide

FROM trailer_match m
JOIN box_office_2000_2024 b ON b.movie_id = m.movie_id

WHERE b.worldwide_usd > 0

GROUP BY b.movie_id, b.title, b.year, b.primary_genre, b.worldwide_usd

HAVING SUM(m.views) > 0

ORDER BY trailer_views DESC;";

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
