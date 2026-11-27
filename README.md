# Kitaphana — a page for every book

A library catalog website in **English, Russian and Turkmen**, modeled on the features of Open Library.
All book data is real and loaded live from the [Open Library API](https://openlibrary.org/developers/api):
more than 30 million books, covers, authors and subjects. Public-domain books open in a built-in reader.

## Start

Double-click **`one click.bat`**. It starts the server and opens <http://127.0.0.1:4173>.
Keep the black window open while you use the site; close it to stop.

Requires [Node.js](https://nodejs.org) 18 or newer and an internet connection.
Without Node, the `.bat` opens `public/index.html` directly: catalog, search and reading still work, but accounts are disabled.

Manual start: `node server.cjs` (set `PORT` to use another port).

## How book data and covers are loaded

When started with `one click.bat`, the browser gets all Open Library data through the local server (`/ol/...`, `/covers/...`):

- The server tries a **direct** connection and the computer's **proxy/VPN** (from `HTTPS_PROXY`) at the same time and keeps using whichever works, so the site keeps working when one route to openlibrary.org is blocked.
- Catalog answers are cached for 15 minutes; **cover pictures are saved in `data/covers/`**, so each cover downloads once and then opens instantly.
- A few seconds after start, the server downloads the pictures of every book on the home page in the background (and refreshes them every 12 hours). The black window reports when they are ready.
- Each book tries up to three picture sources: its cover → the cover of its main edition → the scanned front page of its Internet Archive copy. While a picture loads, the cover shows an animated shimmer; only books with no picture anywhere show a grey cover with the title.

If the site is opened as a plain file (no server), the browser contacts Open Library directly.

## Features

- **Search**: books, authors, full-text "Search Inside", subjects, advanced search; "Zoom In" filters (language, author, subject, decade, publisher, people, places); 8 sort orders; "only books I can read"; pagination
- **Book pages**: cover, Read / Borrow / Preview / Nearby Libraries, ratings with breakdown, reader counts, description, excerpt, subjects / people / places / times, editions table, details, buy links, related carousels
- **Author pages**: photo, dates, biography, links, all works with sorting
- **Browse**: home page shelves and carousels, Subjects directory, subject pages with publishing-history chart, Trending (now → all time), Library Explorer (Dewey Decimal shelves), Random Book
- **Reader**: public-domain books open on the site in the Internet Archive BookReader
- **Accounts** (stored by `server.cjs`): sign up / log in, reading log (Want to Read, Currently Reading, Already Read, Stopped Reading), 1–5 star ratings, private notes, yearly reading goal, reading stats, public lists, account settings
- **Three languages** with correct Russian plurals and Turkmen dates; light and dark themes; mobile layout

## Files

| Path | Purpose |
| --- | --- |
| `one click.bat` | One-click launcher for Windows |
| `server.cjs` | Static server + accounts API (no dependencies) |
| `data/db.json` | Created on first sign-up; holds accounts (passwords are scrypt-hashed). Not committed. |
| `public/index.html` | Page shell |
| `public/css/style.css` | Design tokens and styles |
| `public/js/i18n.js` | All interface text in en / ru / tk, plus subject names |
| `public/js/core.js` | Utilities, Open Library client, server client, router |
| `public/js/components.js` | Header, footer, covers, buttons, carousels |
| `public/js/views.js` | Every page |
| `public/js/app.js` | Routing and event handling |
| `public/img/logo.svg` | Logo |
| `test.cjs` | API tests: `node test.cjs` |

## Data sources

Book data and covers: Open Library, an initiative of the Internet Archive. Borrowing modern ebooks happens on
openlibrary.org / archive.org and needs a free account there. Kitaphana is an independent project.
