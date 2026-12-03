<?php	header("Access-Control-Allow-Origin: *");
    // Data API for the trailer data viz: one row per trailer that matches a film in box_office,
    // with that film's box office. The page (dataviz.html) adds up each film's two most-viewed trailers.

    // create connection to database: both tables (Movie_trailers and box_office) live in mfcarlin's database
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

    // database query
    //   Movie_trailers  one row per video per day it trended: video_id, title, trending_date,
    //                   views, likes, dislikes, comment_count (running totals, so MAX = final count)
    //   box_office      Kaggle box office: release_group (film title), year, domestic, worldwide (text)
    // There's no table saying which film a trailer belongs to, so a trailer is matched to a film
    // when the film's title appears in the trailer's title. If several films match (Avengers vs.
    // Avengers: Infinity War) the longest title wins. Films under 4 characters are skipped because
    // titles like "It" or "Us" would match almost every trailer.
    // The page expects open and dom: open is the domestic gross, dom is the worldwide gross
    // (box_office has no opening weekend column).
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

    $sql =      "SELECT bo.release_group AS film,
                        t.video_id,
                        t.days,
                        t.views,
                        t.likes,
                        t.dislikes,
                        t.comments,
                        CAST(bo.domestic AS DECIMAL(15,0)) AS open,
                        CAST(bo.worldwide AS DECIMAL(15,0)) AS dom
                FROM ($trailers) t
                JOIN box_office bo ON $matches
                JOIN (
                    SELECT t.video_id, MAX(LENGTH(bo.release_group)) AS best
                    FROM ($trailers) t
                    JOIN box_office bo ON $matches
                    GROUP BY t.video_id
                ) m ON m.video_id = t.video_id AND LENGTH(bo.release_group) = m.best;";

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
    $json_array = array(); // so no rows gives [] rather than null
    while( $currentrow = $results->fetch_assoc() ) {
        $json_array[] = $currentrow;
        // add each row through the loop to the json_array variable
    }

    //convert json variable into json format with options
    $json_array = json_encode($json_array, JSON_UNESCAPED_UNICODE);

    // output json to page/caller
    echo $json_array;

    $mysql->close();
?>
