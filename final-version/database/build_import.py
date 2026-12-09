"""Clean the Ember datasets and write CSVs plus one MySQL import file."""
import re, sys, os
import pandas as pd
import numpy as np

SRC = sys.argv[1]          # folder with a1..a5
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)

def key(s):
    """Join key: lowercase, letters/digits only ('Avengers: Endgame' -> 'avengersendgame')."""
    return re.sub(r'[^a-z0-9]', '', str(s).lower().replace('&', 'and'))

# ---------- 1. Box office 2000-2024 (real Box Office Mojo data) ----------
b = pd.read_csv(f"{SRC}/a2/enhanced_box_office_data(2000-2024)u.csv")
box = pd.DataFrame({
    'movie_id':      range(1, len(b) + 1),
    'title':         b['Release Group'],
    'title_key':     b['Release Group'].map(key),
    'year':          b['Year'],
    'year_rank':     b['Rank'],
    'worldwide_usd': b['$Worldwide'].round().astype('Int64'),
    'domestic_usd':  b['$Domestic'].round().astype('Int64'),
    'foreign_usd':   b['$Foreign'].round().astype('Int64'),
    'domestic_pct':  b['Domestic %'],
    'foreign_pct':   b['Foreign %'],
    'genres':        b['Genres'],
    'primary_genre': b['Genres'].str.split(',').str[0].str.strip(),
    'rating':        pd.to_numeric(b['Rating'].str.split('/').str[0], errors='coerce').round(2),
    'vote_count':    b['Vote_Count'].astype('Int64'),
    'language':      b['Original_Language'],
    'countries':     b['Production_Countries'],
})

# ---------- 2. Recent movies 2024-2026 (renamed to match box_office) ----------
r = pd.read_csv(f"{SRC}/a3/recent_movies_2024_2026.csv")
months = {m: i for i, m in enumerate(['January','February','March','April','May','June','July',
                                      'August','September','October','November','December'], 1)}
recent = pd.DataFrame({
    'movie_id':      range(1, len(r) + 1),
    'title':         r['title'],
    'title_key':     r['title'].map(key),
    'year':          r['release_year'],
    'release_month': r['release_month'].map(months).astype('Int64'),
    'release_day':   r['release_day'].astype('Int64'),
    'worldwide_usd': r['box_office_usd'],
    'budget_usd':    r['budget_usd'],
    'genres':        r['genres'],
    'primary_genre': r['genres'].str.split(',').str[0].str.strip(),
    'rating':        r['rating_out_of_10'],
    'vote_count':    r['vote_count'],
    'runtime_min':   r['runtime_minutes'],
    'content_rating': r['content_rating'],
    'director':      r['director'],
    'production_company': r['production_company'],
    'language':      r['language'],
    'countries':     r['country'],
})

# ---------- 3. W2TCH top 250 trailers (one daily snapshot) ----------
w = pd.read_csv(f"{SRC}/a1/w2tch-youtube-trailers-top250.csv")
snap = pd.to_datetime(w['date'])
pub = pd.to_datetime(w['published_date'])
trailers = pd.DataFrame({
    'snapshot_date':  w['date'],
    'trend_rank':     w['rank'],
    'youtube_id':     w['youtube_id'],
    'title':          w['title'],
    'title_key':      w['title'].map(key),
    'release_year':   w['year'].astype('Int64'),
    'media_type':     w['media_type'],
    'video_type':     w['video_type'],
    'video_title':    w['video_title'],
    'published_date': w['published_date'],
    'days_live':      (snap - pub).dt.days,
    'views_day':      w['views_day'],
    'views_total':    w['views_total'],
    # share of all-time views that came in the last day: high = new / surging
    'momentum_pct':   (100 * w['views_day'] / w['views_total']).round(2),
    'youtube_url':    w['youtube_url'],
    'imdb_id':        w['imdb_id'],
    'tmdb_id':        w['tmdb_id'],
})

# ---------- 4. Trailer comment sentiment ----------
p = pd.read_csv(f"{SRC}/a5/preprocessed_youtube_comments.csv")
p['show'] = p['video_title'].str.replace(r'\s*Trailer$', '', regex=True)
TV = {'Stranger Things', 'Squid Game', 'Peaky Blinders', 'Game of Thrones', 'Breaking Bad'}
# names as they appear in box_office (Fast & Furious 7 is listed as "Furious 7")
BOX_NAME = {'Avengers Endgame': 'Avengers: Endgame', 'Fast & Furious 7': 'Furious 7'}
comments = pd.DataFrame({
    'comment_id':  range(1, len(p) + 1),
    'video_id':    p['video_id'],
    'title':       p['show'].map(lambda s: BOX_NAME.get(s, s)),
    'media_type':  np.where(p['show'].isin(TV), 'tv', 'movie'),
    'comment':     p['comment'].astype(str).str.slice(0, 1000),
    'sentiment':   p['sentiment'],           # -1 negative, 0 neutral, 1 positive
})
comments['title_key'] = comments['title'].map(key)

for name, df in [('box_office_2000_2024', box), ('recent_movies', recent),
                 ('trailers_top250', trailers), ('trailer_comments', comments)]:
    df.to_csv(f"{OUT}/{name}.csv", index=False)

# ---------- MySQL import file ----------
def sqltype(col, s):
    if col == 'comment': return 'TEXT'
    if col.endswith('_usd') or col.startswith('views'): return 'BIGINT'
    if pd.api.types.is_integer_dtype(s):
        return 'BIGINT' if s.dropna().abs().max() > 2_000_000_000 else 'INT'
    if pd.api.types.is_float_dtype(s): return 'DECIMAL(12,2)'
    n = max(int(s.dropna().astype(str).str.len().max() or 1), 1)
    return f'VARCHAR({min(max(n + 10, 20), 1000)})'

def lit(v):
    if v is None or (isinstance(v, float) and np.isnan(v)) or v is pd.NA: return 'NULL'
    if isinstance(v, (int, np.integer)): return str(int(v))
    if isinstance(v, (float, np.floating)): return repr(float(v))
    return "'" + str(v).replace('\\', '\\\\').replace("'", "''") + "'"

INDEXES = {
    'box_office_2000_2024': ['PRIMARY KEY (movie_id)', 'KEY (title_key)', 'KEY (year)'],
    'recent_movies':   ['PRIMARY KEY (movie_id)', 'KEY (title_key)'],
    'trailers_top250': ['KEY (title_key)', 'KEY (youtube_id)'],
    'trailer_comments':['PRIMARY KEY (comment_id)', 'KEY (title_key)', 'KEY (video_id)'],
}
with open(f"{OUT}/ember_import.sql", 'w', encoding='utf-8') as f:
    f.write("-- Ember data import. phpMyAdmin > select database > Import > this file.\n"
            "SET NAMES utf8mb4;\n\n")
    for name, df in [('box_office_2000_2024', box), ('recent_movies', recent),
                     ('trailers_top250', trailers), ('trailer_comments', comments)]:
        cols = [f"  `{c}` {sqltype(c, df[c])}" for c in df.columns]
        f.write(f"DROP TABLE IF EXISTS `{name}`;\nCREATE TABLE `{name}` (\n"
                + ",\n".join(cols + ['  ' + i for i in INDEXES[name]])
                + "\n) DEFAULT CHARSET=utf8mb4;\n")
        rows = df.astype(object).where(df.notna(), None).values.tolist()
        collist = ', '.join(f'`{c}`' for c in df.columns)
        for i in range(0, len(rows), 500):
            vals = ',\n'.join('(' + ', '.join(lit(v) for v in row) + ')' for row in rows[i:i+500])
            f.write(f"INSERT INTO `{name}` ({collist}) VALUES\n{vals};\n")
        f.write("\n")
    f.write(open(os.path.join(os.path.dirname(__file__), 'views.sql')).read())

print({n: len(d) for n, d in [('box_office_2000_2024', box), ('recent_movies', recent),
                               ('trailers_top250', trailers), ('trailer_comments', comments)]})
