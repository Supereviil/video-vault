# The Video Vault

The Video Vault is a responsive personal archive for horror films from the late 1970s and 1980s. Its walnut woodgrain, VHS cassette artwork, and amber controls draw on the look of a vintage video rental store. Oliver Higginbotham developed the application for Rasmussen’s Mobile Application Development course in 2026.

## Features

- A curated collection of six horror films with original cover artwork and individual Movie Spotlight views.
- A Horror Resources directory with IMDb links, a release timeline, a subgenre reference, a filterable catalog, and a slide-out navigation panel.
- A Suggest a Movie demonstration form with validation and in-page feedback.
- Bonus Features about practical effects, VHS history, and the directors behind the collection.
- A persistent personal Watchlist with search, priority, notes, and watched status.
- A separate persistent Favorites shelf with ratings, notes, and a prefilled editor for the six original films.
- Three custom ThemeRoller swatches and layouts for desktop and mobile widths.

## Technologies

HTML5, CSS3, JavaScript, jQuery 1.11.1, jQuery Mobile 1.4.5, jQuery Mobile ThemeRoller, and Web Storage (`localStorage`). The application serves static files and performs its processing in the browser.

## Project structure

```text
video-vault/
├── README.md
├── index.html              Home
├── collection.html         Curated film collection
├── details.html            Reusable Movie Spotlight
├── links.html              Resources and Vault Navigation
├── mobile.html             Suggest a Movie demo
├── bonus.html              Bonus Features and internal views
├── watchlist.html          Watchlist and add/edit form
├── favorites.html          Favorites shelf and editor panel
├── index_theme.html        Standalone ThemeRoller demo
├── style.css               Application layout and theme overrides
├── movie-catalog.js        Shared film metadata
├── details.js              Spotlight rendering
├── watchlist.js            Watchlist controls and persistence
├── favorites.js            Favorites controls and persistence
├── images/                 Original cover artwork
├── themes/                 Exported styles, icons and theme assets
└── docs/
    ├── index.html          Operator’s Manual
    ├── style.css           Standalone documentation styles
    └── images/             Screenshots used in the manual
```

The application is served from the project root. GitHub Pages serves the standalone Operator’s Manual from `/docs`.

## Running locally

With Python 3 installed, run this command in the project root.

```sh
python -m http.server 8000
```

Open [the application locally](http://localhost:8000/index.html), [the theme demo](http://localhost:8000/index_theme.html), or [the Operator’s Manual](http://localhost:8000/docs/). Internet access is required for the application’s CDN-hosted jQuery and jQuery Mobile dependencies. The manual loads its styles and screenshots locally.

## Theme system

- **A · VHS Black** styles the main interface, movie cards, standard lists, and forms.
- **B · Amber Tracking** highlights navigation, primary actions, and the Vault Navigation panel.
- **C · 245-Trioxin** styles Bonus Features, the Favorites editor, watched status, success messages, and selected accents.

The original ThemeRoller export lives in `themes/`. Application-specific layouts and refinements live in `style.css`.

## Deployment

The production application and Operator’s Manual are live and were manually verified by the project owner.

- Live production application on Rasmussen SOTD. [The Video Vault](http://sotd.us/oliverhigginbotham/mad/week6/index.html)
- GitHub project repository. [Supereviil/video-vault](https://github.com/Supereviil/video-vault)
- Live Operator’s Manual on GitHub Pages. [The Video Vault: Operator’s Manual](https://supereviil.github.io/video-vault/)

## Limitations

- Suggest a Movie is a demonstration. It validates entries and displays feedback without transmitting or permanently storing submissions.
- Watchlist and Favorites use `videoVault.watchlist.v1` and `videoVault.favorites.v1` in the current browser profile and site. They do not sync between devices or profiles, and clearing browser site data may remove saved collections.
- The application offers no user accounts or server-side database.
