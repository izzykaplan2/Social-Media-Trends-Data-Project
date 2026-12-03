<?php	header("Access-Control-Allow-Origin: *");
    // Data API for the trailer data viz: one row per US trailer of each 2018 film, with the film's
    // box office. The page (dataviz.html) adds up each film's two most-viewed trailers.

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

    // database query
    //   youtube_trending  one row per video per day it trended: video_id, title, trending_date,
    //                     views, likes, dislikes, comment_count (running totals), country
    //   trailer_films     which film each trailer is: video_id, film
    //   box_office_2018   film, opening_weekend, domestic_total
    // Change the table and column names to match your database.
    $sql =      "SELECT tf.film,
                        yt.video_id,
                        COUNT(DISTINCT yt.trending_date) AS days,
                        MAX(yt.views) AS views,
                        MAX(yt.likes) AS likes,
                        MAX(yt.dislikes) AS dislikes,
                        MAX(yt.comment_count) AS comments,
                        bo.opening_weekend AS open,
                        bo.domestic_total AS dom
                FROM youtube_trending yt
                JOIN trailer_films tf ON tf.video_id = yt.video_id
                JOIN box_office_2018 bo ON bo.film = tf.film
                WHERE yt.country = 'US'
                GROUP BY tf.film, yt.video_id, bo.opening_weekend, bo.domestic_total;";

    // submit query to db, receive as $results
    $results = $mysql->query($sql);

    if(!$results) {
        echo "SQL error: ". $mysql->error . " running query <hr>" . $sql . "<hr>";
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
