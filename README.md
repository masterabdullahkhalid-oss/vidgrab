# VidGrab Web: TikTok video downloader without watermark

**Open it: https://masterabdullahkhalid-oss.github.io/vidgrab/**

Save public TikTok videos in your browser as MP4 or MP3. Free, with no account, no pop-ups and nothing to install. Works on Android, iPhone, Windows, Mac and Linux.

## What it does

- Saves the video without the moving TikTok logo when the source offers that file, in normal and HD quality
- Plays the video on the page before you save it
- [TikTok to MP3](https://masterabdullahkhalid-oss.github.io/vidgrab/mp3/): saves the sound
- [Photo downloader](https://masterabdullahkhalid-oss.github.io/vidgrab/photo/): saves every picture of a slideshow
- [Stories](https://masterabdullahkhalid-oss.github.io/vidgrab/story/): type a @username and save the public stories of the last 24 hours
- [Ringtone maker](https://masterabdullahkhalid-oss.github.io/vidgrab/ringtone/): cuts the best seconds of the sound
- [Viral score](https://masterabdullahkhalid-oss.github.io/vidgrab/viral-score/): a free engagement rate calculator with a card to challenge friends
- Copies the caption and hashtags
- Takes up to 100 links at once
- Opens the same video on your phone with a QR code

## Languages

English, Bahasa Indonesia, Bahasa Melayu, Português, Español, Français, Deutsch, Türkçe, العربية, हिन्दी, বাংলা, اردو, [Roman Urdu](https://masterabdullahkhalid-oss.github.io/vidgrab/roman-urdu/), Filipino, ไทย, Tiếng Việt, Русский, 日本語, Italiano, Українська, Polski, 한국어, 繁體中文, Română, Magyar, Ελληνικά, Čeština

## Guides

- [Save a TikTok video to Photos on iPhone](https://masterabdullahkhalid-oss.github.io/vidgrab/guide/save-tiktok-video-iphone/)
- [TikTok video not downloading? 8 things to check](https://masterabdullahkhalid-oss.github.io/vidgrab/guide/tiktok-video-not-downloading/)
- [Make a TikTok sound your ringtone on Android](https://masterabdullahkhalid-oss.github.io/vidgrab/guide/tiktok-sound-ringtone-android/)
- [Back up your own TikTok videos](https://masterabdullahkhalid-oss.github.io/vidgrab/guide/back-up-your-tiktok-videos/)
- [TikTok video download karne ka tarika](https://masterabdullahkhalid-oss.github.io/vidgrab/guide/tiktok-video-download-karne-ka-tarika/)

Save only your own videos or ones you have permission to keep. Private videos cannot be saved. VidGrab is independent and is not made or approved by TikTok.

There is also an [Android app](https://play.google.com/store/apps/details?id=com.kmtech.vidgrab).

## For developers

Static pages, no server. The link goes to TikWM and the file comes from TikTok's servers.

- `python build.py` writes all pages. Texts are in `build.py`, `more.py`, `extra.py`, `score.py`, `versus.py`, `langs.py`, `langs2.py`, `langs3.py`, `langs4.py` (Dutch), `story.py`, `guides2.py` and `guides.py`.
- `app.js` finds and saves the file. `qr.js` draws the code and `clip.js` makes the MP4 of a score, a battle or a photo post; both load only when needed. `style.css` is copied into every page.
- Raise `V` in `build.py` after changing `app.js`, `qr.js`, `clip.js` or a picture.
- After a push that changed texts, `python announce.py` tells Bing and the other IndexNow search engines.
