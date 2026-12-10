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
// Data page: Trailer comments. 50 random comments with their sentiment label.
// Keeps plain-text (English-character) comments and skips ones with profanity.
$sql = "SELECT
    title,
    comment,
    CASE sentiment
        WHEN 1 THEN 'Positive'
        WHEN 0 THEN 'Neutral'
        ELSE 'Negative'
    END AS sentiment

FROM trailer_comments

WHERE CHAR_LENGTH(comment) BETWEEN 30 AND 200
  AND comment REGEXP '^[ -~]+$'
  AND LOWER(comment) NOT REGEXP 'fuck|shit|bitch|dick|pussy|cunt|nigg|fag|whore|slut|bastard|asshole|damn'

ORDER BY RAND()

LIMIT 50;";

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
