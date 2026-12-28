# VidGrab Web

Static page that saves public TikTok videos in the visitor's browser. No server.

- `build.py` holds all texts and writes the pages: `python build.py`. `more.py` holds the search titles, the TikTok to MP3 pages, the photo tool and eight more languages (15 in all). After a push, `python announce.py` tells Bing about the pages.
- `app.js` finds the file through TikWM and saves it.
- Raise `V` in `build.py` after changing `app.js` or `style.css`.
