# JSON data endpoints

PHP pages that query the class database and return JSON for the grids and charts.
These need a PHP server (the class server), not GitHub Pages.

## Setup
Copy `config.example.php` to `config.php` and put in the database password (ask Izzy).
`config.php` is gitignored.

## Endpoints
### `genres.php`
One object per genre, sorted by average engagement.

| field | meaning |
|---|---|
| genre | movie genre |
| trailer_count | trailers in that genre |
| total_views / avg_views | views summed / averaged |
| total_likes, total_comments | summed |
| avg_engagement_rate | mean of each trailer's (likes + comments) / views × 100 |
| pooled_engagement_rate | genre totals: (all likes + all comments) / all views × 100 |

```js
fetch('api/genres.php').then(r => r.json()).then(data => console.log(data));
```

### `search-trailers.php`

Used by `ember-website/index.html`. A GET request with `?search=Rampage` returns up to 50 matching rows from `Movie_trailers`, ordered by views. The fields are `video_id`, `title`, `channel_title`, `views`, `likes`, `comment_count`, and `trending_date`. This endpoint preserves separate trending-date snapshots of the same video.

Upload both the `api/` and `ember-website/` folders to the same PHP website, keeping them beside each other. Create `api/config.php` on that server from the connection example and use the verified database host, username, password, and exact database name `mfcarlin_youtubetrending`. The screenshot showed the username `mfcarlin_group2_users`. Confirm the host with the team because a server-side PHP connection may use a different host from DataGrip. The config must define `$mysqli`.

Test `api/search-trailers.php?search=Rampage` in the browser first. It should return a JSON array. Then open `ember-website/index.html` on that same PHP website and search for Rampage. An empty search returns an empty array. PHP and the live database have not been tested from the local development environment.

### `charts.php?chart=…`
Rows for the three charts on `ember-website/analytics.html`, rendered by `ember-website/izzycharts/charts.js`.
Reads from the table set in `VIDEOS_TABLE` at the top of the file (default `USvideos`, the Kaggle US trending data).

| `chart=` | rows | renderer |
|---|---|---|
| `trajectories` | video_id, title, day, views (8 most-viewed official trailers) | `renderTrajectories` |
| `heatmap` | weekday (0 = Mon), hour (UTC), videos | `renderHeatmap` |
| `controversy` | video_id, title, views, comment_rate, dislike_share (400 most-viewed videos) | `renderControversy` |

```js
fetch('../api/charts.php?chart=heatmap').then(r => r.json()).then(rows => console.log(rows));
```

### `boxoffice.php?search=…`
Box office totals from the Kaggle "Enhanced Box Office Data (2000–2024)" table in the separate `ikaplan_boxoffice` database.
Connects through `boxoffice-config.php` (copy `boxoffice-config.example.php`; gitignored), not `config.php`.
Reads the `box_office` table (`BOXOFFICE_TABLE` at the top of the file). Create it in phpMyAdmin, then import the CSV into it and skip 1 line so the header row is left out:

```sql
CREATE TABLE `box_office` (
  `rank` VARCHAR(20),
  `release_group` VARCHAR(255),
  `worldwide` VARCHAR(30),
  `domestic` VARCHAR(30),
  `domestic_pct` VARCHAR(20),
  `foreign_gross` VARCHAR(30),
  `foreign_pct` VARCHAR(20),
  `year` VARCHAR(10),
  `genres` VARCHAR(255),
  `rating` VARCHAR(30),
  `vote_count` VARCHAR(30),
  `original_language` VARCHAR(20),
  `production_countries` VARCHAR(500)
) CHARACTER SET utf8mb4;
```
Used by the homepage search: `?search=Rampage` returns up to 10 films whose title contains the text, ordered by worldwide gross.

| field | meaning |
|---|---|
| title | `Release Group` |
| year | release year |
| worldwide, domestic, foreign | gross in dollars |
| domestic_pct | share of worldwide gross earned domestically |
