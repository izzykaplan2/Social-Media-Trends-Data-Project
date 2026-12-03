<?php	header("Access-Control-Allow-Origin: *");
    // Data API for the trailer data viz: for the 8 most-viewed trailers, their views on each day
    // they trended. The page (dataviz.html) turns each trailer's days into one line.

    // create connection to database: put your own account and database here
    $host = "webdev.iyaserver.com"; // database server address
    $userid = "mfcarlin_group2_users";       // database user account name
    $userpw = "databaseclass2026";   // database user password
    $db = "mfcarlin_youtubetrending";           // database name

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
    $mysql->set_charset("utf8mb4"); // so emoji and accented letters in titles come through intact

    // database query: the top 8 US trailers (by their highest view count), then every day each of
    // them trended. Movie_trailers is the trailer table the homepage search uses. If trending_date is Kaggle's
    // text (18.14.01) STR_TO_DATE turns it into a real date; if it's already a date, DATE() keeps it.
    $sql =      "SELECT yt.video_id,
                        yt.title,
                        COALESCE(STR_TO_DATE(yt.trending_date, '%y.%d.%m'), DATE(yt.trending_date)) AS trending_date,
                        MAX(yt.views) AS views
                FROM Movie_trailers yt
                JOIN (
                    SELECT video_id, MAX(views) AS top_views
                    FROM Movie_trailers
                    WHERE title LIKE '%trailer%' OR title LIKE '%teaser%'
                    GROUP BY video_id
                    ORDER BY top_views DESC
                    LIMIT 8
                ) top ON top.video_id = yt.video_id
                GROUP BY yt.video_id, yt.title, yt.trending_date
                ORDER BY yt.video_id, trending_date;";

    // submit query to db, receive as $results
    $results = $mysql->query($sql);

    if(!$results) {
        echo "SQL error: ". $mysql->error . " running query <hr>" . $sql . "<hr>";
        // list every table in this database with its columns, so the right names are easy to find
        echo "Tables in " . $db . ":<br>";
        $tables = $mysql->query("SHOW TABLES");
        while ($tables && $t = $tables->fetch_row()) {
            $cols = array();
            $colres = $mysql->query("SHOW COLUMNS FROM `" . $t[0] . "`");
            while ($colres && $c = $colres->fetch_assoc()) { $cols[] = $c['Field'] . " (" . $c['Type'] . ")"; }
            echo "<b>" . $t[0] . "</b>: " . implode(", ", $cols) . "<br>";
        }
        exit();
    }

    // loop through results one row at a time
    $json_array = array();
    while( $currentrow = $results->fetch_assoc() ) {
        $json_array[] = $currentrow;
    }

    // output json to page/caller
    // INVALID_UTF8_SUBSTITUTE: a title with a broken character would otherwise make json_encode
    // fail and print nothing at all
    $json = json_encode($json_array, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    echo ($json === false) ? "JSON error: " . json_last_error_msg() : $json;

    $mysql->close();
?>
