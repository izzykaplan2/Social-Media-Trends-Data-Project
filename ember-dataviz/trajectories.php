<?php	header("Access-Control-Allow-Origin: *");
    // Data API for the trailer data viz: for the 8 most-viewed trailers, their views on each day
    // they trended. The page (dataviz.html) turns each trailer's days into one line.

    // create connection to database: put your own account and database here
    $host = "webdev.iyaserver.com"; // database server address
    $userid = "YOUR_DB_USER";       // database user account name
    $userpw = "YOUR_DB_PASSWORD";   // database user password
    $db = "YOUR_DB_NAME";           // database name

    // create db connection
    $mysql = new mysqli(
        $host,
        $userid,
        $userpw,
        $db);

    if ($mysql->connect_error) {
        echo "Connection error: " . $mysql->connect_error;
        exit();
    }

    // database query: the top 8 trailers (by their highest view count, US and India), then every
    // day each of them trended. Same tables as films.php.
    // trending_date has to be a real DATE. If it's still Kaggle's text (18.14.01), use
    // STR_TO_DATE(yt.trending_date, '%y.%d.%m') in both places it appears below.
    $sql =      "SELECT yt.video_id,
                        yt.title,
                        yt.trending_date,
                        MAX(yt.views) AS views
                FROM youtube_trending yt
                JOIN (
                    SELECT video_id, MAX(views) AS top_views
                    FROM youtube_trending
                    WHERE title LIKE '%trailer%' OR title LIKE '%teaser%'
                    GROUP BY video_id
                    ORDER BY top_views DESC
                    LIMIT 8
                ) top ON top.video_id = yt.video_id
                GROUP BY yt.video_id, yt.title, yt.trending_date
                ORDER BY yt.video_id, yt.trending_date;";

    // submit query to db, receive as $results
    $results = $mysql->query($sql);

    if(!$results) {
        echo "SQL error: ". $mysql->error . " running query <hr>" . $sql . "<hr>";
        exit();
    }

    // loop through results one row at a time
    $json_array = array();
    while( $currentrow = $results->fetch_assoc() ) {
        $json_array[] = $currentrow;
    }

    // output json to page/caller
    echo json_encode($json_array, JSON_UNESCAPED_UNICODE);

    $mysql->close();
?>
