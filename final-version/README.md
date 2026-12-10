# Ember: FINAL VERSION (work from this folder)

**This folder is the current version of the Ember site, as of Dec 8, 2026.**
Make new changes here. The other folders (`ember-website/`, `matthew-copy/`, `IzzyVersion/`) are older copies kept for reference.

## What's in this folder

```
final-version/
├── ember-website/            the site: upload this folder to the class server
│   ├── index.html            homepage: trailer spiral, Hit or Flop game, trailer search
│   ├── analytics.html        Conclusions page: the 3 findings with live charts
│   ├── hitflop.js            Hit or Flop game logic (plain JavaScript)
│   ├── EmberSite08/          PHP pages that query the database and return JSON
│   │   ├── c1_hype_vs_box.php            Finding 1: trailer views vs. worldwide box office
│   │   ├── c2_engagement_predictors.php  Finding 2: how well each trailer metric tracks box office (r)
│   │   ├── c3_hype_vs_hits.php           Finding 3: actual vs. expected box office (sleeper hits / overhyped)
│   │   └── game_trailers.php             Hit or Flop game: each movie's top trailer + box office
│   ├── about.html, resources.html, narrative.html, style.css, assets/, ...
├── api/                      older JSON endpoints used by the homepage search and spiral
└── database/
    ├── ember_import.sql      creates and fills the tables (import in phpMyAdmin)
    ├── build_import.py       the script that cleaned the Kaggle datasets into ember_import.sql
    └── views.sql             the summary views and the trailer_match table (included in ember_import.sql)
```

## Changes in this version
- **Analytics is now "Conclusions"** in the nav on every page (the file is still `analytics.html`).
- **Conclusions page rebuilt** around 3 findings, each with a live chart from the database, a plain-language takeaway, chart lead-ins that explain the colors, and a caveat.
- **Hit or Flop game** added to the homepage. Each guess pops up one of the 3 questions and links to its finding.
- **Shared navigation and Narrative** connect the trailer rankings to an enlarged trailer, its audience metrics, release-specific box-office figures, and the relevant Conclusions charts.

## Database password: read this
This repo is public, so the PHP files in `ember-website/EmberSite08/` have the placeholder `YOUR_PASSWORD_HERE`.
**Do not upload these PHP files over the ones on the server**, or the site will lose its database connection.
If you need fresh copies on the server, put the real password back in the `$userpw` line after uploading.

## Database tables used
| Table | What it holds |
|---|---|
| `box_office_2000_2024` | Cleaned Box Office Mojo data 2000–2024 (worldwide, domestic, foreign) |
| `trailer_match` | Links each 2017–18 trending trailer to its movie in `box_office_2000_2024` |
| `trailer_comments` | ~64k trailer comments labeled positive / neutral / negative |
| `trailers_top250` | One-day snapshot of the top 250 YouTube trailers |
| `recent_movies` | 2024–2026 dataset; its box office figures look estimated, so it is not used for conclusions |
