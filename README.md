# Notes Keeper Pro

A fast, offline-ready, vanilla web application for capturing, organizing, tagging, and searching personal notes.

## Live Demo

- **Netlify:** [https://notes-keeper-pro.netlify.app](https://notes-keeper-pro.netlify.app) *(placeholder)*
- **Vercel:** [https://notes-keeper-pro.vercel.app](https://notes-keeper-pro.vercel.app) *(placeholder)*

## Problem Statement

Many quick note-taking apps require accounts, heavy frameworks, or constant internet access just to jot down ideas, manage checklists, and filter notes by tags. Notes Keeper Pro solves this by providing a zero-dependency, browser-native workspace with instant search, colour coding, pinning, archiving, and trash recovery stored locally on the user's device.

## Features

- [x] Create, edit, and auto-save notes (500ms debounce) with live relative save status (`Saved just now` / `Saved Xs ago`)
- [x] Pin/unpin notes from cards or the editor modal (top Pinned section)
- [x] Archive/unarchive notes from cards or the editor modal
- [x] Soft-delete to Trash, Restore, Delete Forever, and Empty Trash with confirmation dialogs
- [x] 8 accessible pastel colour presets applied as card left borders and light background tints
- [x] Inline tag creation (`Enter` or `,`) and removal (`×`)
- [x] Dynamic sidebar multi-select tag filter with `AND` / `OR` matching
- [x] Debounced search (200ms) across title and body with XSS-safe `<mark>` highlighting
- [x] Sort by Last edited, Created date, or Title (A–Z)
- [x] Responsive CSS masonry layout (1, 2, 3, and 4 columns) and full-screen mobile editor sheet
- [x] Accessible keyboard navigation (`Escape` to close, `aria-live="polite"` status, `>= 4.5:1` contrast)

## Tech Stack

- **HTML5** (semantic landmarks, modal dialog attributes, ARIA live regions)
- **CSS3** (custom properties, CSS columns masonry, mobile-first media queries)
- **JavaScript (ES6+ Modules)** (no frameworks, no build step, `localStorage` persistence)

## Folder Structure

```text
notes-keeper-pro/
├── assets/
│   ├── fonts/
│   ├── icons/
│   └── images/
├── css/
│   ├── responsive.css
│   └── style.css
├── data/
│   └── seed.json
├── js/
│   ├── app.js
│   ├── storage.js
│   └── ui.js
├── .gitignore
├── index.html
├── netlify.toml
├── README.md
└── vercel.json
```

## How to Run Locally

Because the app uses ES6+ modules (`type="module"`) and fetches `./data/seed.json`, serve it over HTTP rather than opening `index.html` via `file://`:

1. Open the project folder in VS Code.
2. Install/enable the **Live Server** extension.
3. Right-click `index.html` and select **Open with Live Server**.
   *(Alternatively, run `npx serve .` or `python -m http.server 8080` and open `http://localhost:8080`.)*

## Known Limitations

- **Local storage only:** Notes are persisted in browser `localStorage` (`notes:items`) and are not synced across devices or browsers. Clearing browser site data will remove saved notes.
- **Storage quota:** Browser `localStorage` is typically limited to ~5 MB per origin.

## AI Tool Usage Declaration

- **Antigravity** was used for project scaffolding, modular JavaScript implementation, responsive CSS styling, accessibility refinements, and documentation.

## Acknowledgements

- [MDN Web Docs](https://developer.mozilla.org/) — HTML5, CSS3, ES Modules, and Web Storage API references
- [W3Schools](https://www.w3schools.com/) — CSS layout and JavaScript DOM references
