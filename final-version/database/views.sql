-- =====================================================================
-- VIEWS for Ember. Assumes your existing 2017-18 trending table is
-- `Youtube_trending_dataset2USvideos` (swap the name below if you use
-- `Youtube_trending_dataset_USvideos` instead).
-- =====================================================================

-- 1) Match 2017-18 trending trailers to box_office movies (built once as a
--    table so pages load fast). One row per trailer video, peak stats.
DROP TABLE IF EXISTS `trailer_match`;
CREATE TABLE `trailer_match` AS
SELECT t.video_id,
       MAX(t.title)          AS video_title,
       MAX(t.channel_title)  AS channel_title,
       MAX(CAST(t.views AS UNSIGNED))          AS views,
       MAX(CAST(t.likes AS UNSIGNED))          AS likes,
       MAX(CAST(t.dislikes AS UNSIGNED))       AS dislikes,
       MAX(CAST(t.comment_count AS UNSIGNED))  AS comment_count,
       b.movie_id,
       CHAR_LENGTH(b.title)  AS title_len
FROM `Youtube_trending_dataset2USvideos` t
JOIN `box_office_2000_2024` b
  ON b.year BETWEEN 2017 AND 2019
 AND CHAR_LENGTH(b.title) >= 4
 AND LOWER(t.title) LIKE CONCAT('%', LOWER(b.title), '%')
WHERE LOWER(t.title) LIKE '%trailer%' OR LOWER(t.title) LIKE '%teaser%'
GROUP BY t.video_id, b.movie_id, CHAR_LENGTH(b.title);

-- if a video matched two movies (e.g. "Incredibles" and "Incredibles 2"),
-- keep the longer, more specific title
DELETE m1 FROM `trailer_match` m1
JOIN `trailer_match` m2
  ON m1.video_id = m2.video_id AND m1.title_len < m2.title_len;

-- 2) One row per movie: total trailer views/engagement next to box office.
--    -> Conclusion 1 (views vs gross) and 2 (engagement rates vs gross)
CREATE OR REPLACE VIEW `v_movie_trailer_stats` AS
SELECT b.movie_id, b.title, b.year, b.primary_genre,
       COUNT(m.video_id)                         AS trailer_count,
       SUM(m.views)                              AS trailer_views,
       SUM(m.likes)                              AS trailer_likes,
       SUM(m.comment_count)                      AS trailer_comments,
       ROUND(100 * SUM(m.likes) / SUM(m.views), 3)          AS like_rate_pct,
       ROUND(100 * SUM(m.comment_count) / SUM(m.views), 3)  AS comment_rate_pct,
       ROUND(100 * SUM(m.likes) / NULLIF(SUM(m.likes) + SUM(m.dislikes), 0), 1) AS approval_pct,
       b.worldwide_usd, b.domestic_usd, b.foreign_usd, b.domestic_pct, b.rating
FROM `trailer_match` m
JOIN `box_office_2000_2024` b ON b.movie_id = m.movie_id
GROUP BY b.movie_id, b.title, b.year, b.primary_genre, b.worldwide_usd,
         b.domestic_usd, b.foreign_usd, b.domestic_pct, b.rating;

-- 3) The headline numbers: correlation (r) of each trailer metric with
--    worldwide gross, on log scale. Closer to 1 = stronger predictor.
CREATE OR REPLACE VIEW `v_metric_correlations` AS
SELECT 'Trailer views' AS metric,
       ROUND((AVG(LN(trailer_views)*LN(worldwide_usd)) - AVG(LN(trailer_views))*AVG(LN(worldwide_usd)))
             / (STDDEV_POP(LN(trailer_views))*STDDEV_POP(LN(worldwide_usd))), 2) AS r, COUNT(*) AS movies
FROM `v_movie_trailer_stats` WHERE trailer_views > 0 AND worldwide_usd > 0
UNION ALL
SELECT 'Trailer likes',
       ROUND((AVG(LN(trailer_likes)*LN(worldwide_usd)) - AVG(LN(trailer_likes))*AVG(LN(worldwide_usd)))
             / (STDDEV_POP(LN(trailer_likes))*STDDEV_POP(LN(worldwide_usd))), 2), COUNT(*)
FROM `v_movie_trailer_stats` WHERE trailer_likes > 0 AND worldwide_usd > 0
UNION ALL
SELECT 'Like rate (likes / views)',
       ROUND((AVG(like_rate_pct*LN(worldwide_usd)) - AVG(like_rate_pct)*AVG(LN(worldwide_usd)))
             / (STDDEV_POP(like_rate_pct)*STDDEV_POP(LN(worldwide_usd))), 2), COUNT(*)
FROM `v_movie_trailer_stats` WHERE worldwide_usd > 0
UNION ALL
SELECT 'Comment rate (comments / views)',
       ROUND((AVG(comment_rate_pct*LN(worldwide_usd)) - AVG(comment_rate_pct)*AVG(LN(worldwide_usd)))
             / (STDDEV_POP(comment_rate_pct)*STDDEV_POP(LN(worldwide_usd))), 2), COUNT(*)
FROM `v_movie_trailer_stats` WHERE worldwide_usd > 0;

-- 4) Chart-ready buckets: average gross by trailer-view tier
CREATE OR REPLACE VIEW `v_views_tiers` AS
SELECT CASE WHEN trailer_views <  1000000 THEN '1) Under 1M'
            WHEN trailer_views <  5000000 THEN '2) 1M-5M'
            WHEN trailer_views < 20000000 THEN '3) 5M-20M'
            ELSE '4) 20M+' END AS views_tier,
       COUNT(*) AS movies,
       ROUND(AVG(worldwide_usd)) AS avg_worldwide_usd,
       ROUND(AVG(like_rate_pct), 2) AS avg_like_rate_pct
FROM `v_movie_trailer_stats`
GROUP BY views_tier ORDER BY views_tier;

-- 5) Trailer comment sentiment per title, joined to box office (movies only)
--    -> option for Conclusion 3
CREATE OR REPLACE VIEW `v_sentiment_vs_box` AS
SELECT c.title, c.media_type,
       COUNT(*) AS comments,
       ROUND(100 * AVG(c.sentiment =  1), 1) AS pct_positive,
       ROUND(100 * AVG(c.sentiment =  0), 1) AS pct_neutral,
       ROUND(100 * AVG(c.sentiment = -1), 1) AS pct_negative,
       ROUND(AVG(c.sentiment), 3)            AS avg_sentiment,
       b.year, b.worldwide_usd
FROM `trailer_comments` c
LEFT JOIN `box_office_2000_2024` b ON b.title_key = c.title_key
GROUP BY c.title, c.media_type, b.year, b.worldwide_usd;

-- 6) Today's top-250 trailers (W2TCH snapshot), with box office where the
--    film already exists in box_office (older titles only)
CREATE OR REPLACE VIEW `v_top250_now` AS
SELECT t.trend_rank, t.title, t.release_year, t.media_type, t.video_type,
       t.views_day, t.views_total, t.momentum_pct, t.days_live, t.youtube_url,
       b.worldwide_usd
FROM `trailers_top250` t
LEFT JOIN `box_office_2000_2024` b ON b.title_key = t.title_key AND b.year = t.release_year
ORDER BY t.trend_rank;

-- 7) Genre + domestic vs international split (2000-2024)
CREATE OR REPLACE VIEW `v_genre_summary` AS
SELECT primary_genre, COUNT(*) AS movies,
       ROUND(AVG(worldwide_usd)) AS avg_worldwide_usd,
       ROUND(AVG(domestic_pct), 1) AS avg_domestic_pct,
       ROUND(AVG(foreign_pct), 1)  AS avg_foreign_pct,
       ROUND(AVG(rating), 2)       AS avg_rating
FROM `box_office_2000_2024`
WHERE primary_genre IS NOT NULL
GROUP BY primary_genre HAVING movies >= 20
ORDER BY avg_worldwide_usd DESC;

-- 8) Optional: all years in one list (2025-26 rows come from recent_movies,
--    whose box office figures look estimated -- see notes before using)
CREATE OR REPLACE VIEW `v_box_office_all` AS
SELECT title, title_key, year, worldwide_usd, primary_genre, rating, 'boxofficemojo' AS source
FROM `box_office_2000_2024`
UNION ALL
SELECT title, title_key, year, worldwide_usd, primary_genre, rating, 'recent_estimated'
FROM `recent_movies` WHERE year > 2024;
