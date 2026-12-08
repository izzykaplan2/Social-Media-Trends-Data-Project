<?php
// Every daily trending snapshot of every trailer, for the home page period picker.
// The source table keeps one row per video per trending day. The page groups these rows into
// periods in the browser, so it can show what is new, what is still holding on, and how a
// period compares with an earlier one.
//
// trending_date is read in PHP, not with STR_TO_DATE, because rows can store it in more than one way:
// Kaggle text '17.14.11' (yy.dd.mm), a DATE '2018-01-14', a DATETIME, or '01/14/2018'.
// Rows whose date still can't be read are counted, never silently dropped: open
// api/trailer-days.php?check=1 to see how many trailer rows the source table has, how many were read, the date
// range, and examples of any dates that weren't understood.
header('Content-Type: application/json; charset=utf-8');

if (!is_file(__DIR__ . '/config.php')) {
    http_response_code(503);
    echo json_encode(['error' => 'The database connection has not been configured.']);
    exit;
}

// Returns 'YYYY-MM-DD', or null if the value isn't a date we recognise.
function ember_day($raw) {
    $raw = trim((string)$raw);
    if (preg_match('/^(\d{2})\.(\d{2})\.(\d{2})$/', $raw, $m)) {            // Kaggle yy.dd.mm
        [$y, $d, $mo] = [2000 + (int)$m[1], (int)$m[2], (int)$m[3]];
    } elseif (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})/', $raw, $m)) {      // DATE / DATETIME / ISO text
        [$y, $mo, $d] = [(int)$m[1], (int)$m[2], (int)$m[3]];
    } elseif (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/', $raw, $m)) { // US m/d/yyyy
        [$mo, $d, $y] = [(int)$m[1], (int)$m[2], (int)$m[3]];
        if ($y < 100) $y += 2000;
    } else {
        return null;
    }
    return checkdate($mo, $d, $y) ? sprintf('%04d-%02d-%02d', $y, $mo, $d) : null;
}

try { 
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    require __DIR__ . '/config.php';
    $mysqli->set_charset('utf8mb4');

    // Movie_trailers holds only 41 rows (Nov 14–20, 2017): it was cut from the 1,000-row sample table.
    // The fuller Kaggle import is Youtube_trending_dataset2USvideos, so trailers are picked out of it here:
    // titles with "trailer" or "teaser", in Film & Animation (1) or Entertainment (24). The category
    // filter keeps out game trailers (20) and music teasers (10), which are common in this data.
    $source = 'Youtube_trending_dataset2USvideos';
    $columns = [];
    $cols = $mysqli->query("SHOW COLUMNS FROM `$source`");
    while ($c = $cols->fetch_assoc()) $columns[strtolower($c['Field'])] = true;
    foreach (['video_id', 'title', 'channel_title', 'trending_date', 'views', 'likes', 'comment_count'] as $need) {
        if (!isset($columns[$need])) {
            http_response_code(500);
            echo json_encode(['error' => "$source has no $need column.", 'columns' => array_keys($columns)]);
            exit;
        }
    }
    $category = isset($columns['category_id']) ? "AND category_id IN (1, 24)" : "";
    $result = $mysqli->query("SELECT video_id, title, channel_title, trending_date, views, likes, comment_count
                              FROM `$source`
                              WHERE (title LIKE '%trailer%' OR title LIKE '%teaser%') $category");

    $excluded = ['9oFP-pOMNwE' => true, 'PGWBA_OzCE4' => true];   // holiday ad and commentary video
    $byKey = [];
    $total = 0; $unread = 0; $unreadSamples = [];
    while ($row = $result->fetch_assoc()) {
        $total++;
        if (isset($excluded[$row['video_id']])) continue;
        $day = ember_day($row['trending_date']);
        if ($day === null) {
            $unread++;
            if (count($unreadSamples) < 10) $unreadSamples[] = $row['trending_date'];
            continue;
        }
        // One row per video per day: if a day was recorded twice, keep its highest numbers.
        $key = $row['video_id'] . '|' . $day;
        $views = (int)$row['views'];
        if (isset($byKey[$key]) && $byKey[$key]['views'] >= $views) continue;
        $byKey[$key] = [
            'video_id' => $row['video_id'], 'title' => $row['title'], 'channel_title' => $row['channel_title'],
            'day' => $day, 'views' => $views, 'likes' => (int)$row['likes'], 'comment_count' => (int)$row['comment_count'],
        ];
    }
    $result->free();

    $data = array_values($byKey);
    usort($data, fn($a, $b) => [$a['day'], $a['video_id']] <=> [$b['day'], $b['video_id']]);

    if (isset($_GET['check'])) {
        // Diagnostics only: counts and examples, so the team can compare with what cPanel shows.
        $days = array_unique(array_column($data, 'day'));
        sort($days);
        $tables = [];
        $list = $mysqli->query("SHOW TABLES");
        while ($t = $list->fetch_row()) {
            $count = $mysqli->query("SELECT COUNT(*) FROM `" . str_replace('`', '``', $t[0]) . "`")->fetch_row()[0];
            $tables[$t[0]] = (int)$count;
        }
        echo json_encode([
            'database' => $mysqli->query("SELECT DATABASE()")->fetch_row()[0],
            'source_table' => $source,
            'category_filter' => $category !== '',
            'trailer_rows_in_source' => $total,
            'rows_with_readable_dates' => $total - $unread,
            'rows_with_unreadable_dates' => $unread,
            'unreadable_date_examples' => $unreadSamples,
            'video_days_returned' => count($data),
            'trailers' => count(array_unique(array_column($data, 'video_id'))),
            'distinct_days' => count($days),
            'first_day' => $days[0] ?? null,
            'last_day' => $days ? $days[count($days) - 1] : null,
            'tables_and_row_counts' => $tables,
        ], JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    header('X-Ember-Ranking: trailer-days-v1');
    echo json_encode($data, JSON_INVALID_UTF8_SUBSTITUTE);
} catch (mysqli_sql_exception $error) {
    http_response_code(500);
    echo json_encode(['error' => 'Daily trailer data is temporarily unavailable.']);
}
