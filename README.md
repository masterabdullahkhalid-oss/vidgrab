# VidGrab Web: TikTok video downloader without watermark

**Open it: https://vidgrabweb.com/**

Save public TikTok videos in your browser as MP4 or MP3. Free, with no account, no pop-ups and nothing to install. Works on Android, iPhone, Windows, Mac and Linux.

## What it does

- Saves the video without the moving TikTok logo when the source offers that file, in normal and HD quality
- Plays the video on the page before you save it
- [TikTok to MP3](https://vidgrabweb.com/mp3/): saves the sound
- [Photo downloader](https://vidgrabweb.com/photo/): saves every picture of a slideshow
- [Stories](https://vidgrabweb.com/story/): type a @username and save the public stories of the last 24 hours
- [Ringtone maker](https://vidgrabweb.com/ringtone/): cuts the best seconds of the sound
- [Viral score](https://vidgrabweb.com/viral-score/): a free engagement rate calculator with a card to challenge friends
- Copies the caption and hashtags
- Takes up to 100 links at once
- Opens the same video on your phone with a QR code

## Languages

English, Bahasa Indonesia, Bahasa Melayu, Português, Español, Français, Deutsch, Türkçe, العربية, हिन्दी, বাংলা, اردو, [Roman Urdu](https://vidgrabweb.com/roman-urdu/), Filipino, ไทย, Tiếng Việt, Русский, 日本語, Italiano, Українська, Polski, 한국어, 繁體中文, Română, Magyar, Ελληνικά, Čeština

## Guides

- [Save a TikTok video to Photos on iPhone](https://vidgrabweb.com/guide/save-tiktok-video-iphone/)
- [TikTok video not downloading? 8 things to check](https://vidgrabweb.com/guide/tiktok-video-not-downloading/)
- [Make a TikTok sound your ringtone on Android](https://vidgrabweb.com/guide/tiktok-sound-ringtone-android/)
- [Back up your own TikTok videos](https://vidgrabweb.com/guide/back-up-your-tiktok-videos/)
- [TikTok video download karne ka tarika](https://vidgrabweb.com/guide/tiktok-video-download-karne-ka-tarika/)

Save only your own videos or ones you have permission to keep. Private videos cannot be saved. VidGrab is independent and is not made or approved by TikTok.

There is also an [Android app](https://play.google.com/store/apps/details?id=com.kmtech.vidgrab).

## For developers

Static pages, no server. The link goes to TikWM and the file comes from TikTok's servers.

- `python build.py` writes all pages. Texts are in `build.py`, `more.py`, `extra.py`, `score.py`, `versus.py`, `langs.py`, `langs2.py`, `langs3.py`, `langs4.py` (Dutch), `story.py`, `guides2.py` and `guides.py`.
- `app.js` finds and saves the file. `qr.js` draws the code and `clip.js` makes the MP4 of a score, a battle or a photo post; both load only when needed. `style.css` is copied into every page.
- `/my-tiktok/`: words in `mytiktok_words.py`, look in `mytiktok.css`, reader `mydata.js`, page `mytiktok.js`. Its policy lets nothing out: never add ads, counting or a foreign address there.
- `vendor/` holds other people's programs, pinned; list each in `CREDITS` (build.py) and `vendor/SHA256SUMS`.
- `page_dates.json` is written by the build: it keeps the day each page last changed, for the sitemap. Commit it.
- Tests: `python -m pytest -q tests` (Python, Playwright, Chrome and ffmpeg needed).
- Raise `V` in `build.py` after changing `app.js`, `qr.js`, `clip.js` or a picture.
- After a push that changed texts, `python announce.py` tells Bing and the other IndexNow search engines.
