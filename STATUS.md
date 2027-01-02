# Status against the master prompt (stage 1 LIVE since 2 Jan 2027, V=55, tag v55, 9c221aca; rollback: tag v54)

Tests, 2 Jan 2027, real Chrome on Windows: `python -m pytest -q tests` = 41 passed (`test_pages` 26, `test_parts` 8, `test_speech` 7).

| Stage 1 | State | Proof |
|---|---|---|
| Speech: language, task, codes, run again, second reader, own library | done | `test_speech.py`, real Whisper, English speech; the better reader read the same sentence correctly in 42 s, download included (by hand) |
| WhatsApp parts with Mediabunny 1.66.8 | done | `test_parts.py`. 720x1280 video on this computer: copied 25 s part 0.07 s, picture identical bit for bit; exact cut 4.2 s per 10 s; old way 26 s per 10 s |
| Second audit: size and Wi-Fi before the speech download; "a part can be shorter" and "Exact length (slower)" as a choice | done | tests in `test_pages.py` and `test_parts.py`, seen at 360 px light, dark, Urdu, and desktop; 28 languages, not read by native speakers |
| Access check (skill `accessibility`) | done for the two panels | axe with both panels open, light, dark, Urdu; visible focus on 18 Tab stops, 320 px wide: by hand. Not checked: high contrast mode, 200% zoom, screen reader |
| `wneedchrome` in 28 languages | done | `caption_words.py`; source developer.chrome.com/docs/ai/translator-api; no native speaker has read them |
| Sitemap dates | done | `page_dates.json` (fingerprint per page, build.py); test compares it with `sitemap.xml` |
| `/apps/` | done | LCP 2.3 and 2.4 s with slow processor (4x) and 4.8 Mbit/s, local, two runs; one label mismatch (Pause button) found on the live page by axe; the repair in V=56 was not enough, mended in V=57 on branch `stage-3`, not live; en and id descriptions shortened |
| `ru` title | done | 66 to 56 characters. Ten other titles have 63 to 65 and were left, to keep their place in search |
| Test system | done | GitHub Actions run 53276480730 all green: 41 tests, build check, Lighthouse against V=54 on the same machine: home 100/100/96/100, `/apps/` 98/100/100/92, the same before and after |
| Live look | done | home, `/ur/`, `/apps/`, `/credits.html` without errors; a real TikTok video found and saved; a part of it copied in 0.05 s (key frames every 1 to 2 s, so parts are only a little shorter) |
| `/credits.html` | done | test: everything in `vendor/` must be named there |

How a part is cut: on the last key frame before the wanted length, so a part is never longer than chosen but may be
shorter (30 s can become 25 s). No key frame after 60% of the length: exact cut, encoded. Mediabunny fails: old way.
Mediabunny's own default is not used: it hides the seconds since the last key frame in the file, and a player that
ignores the edit list would show them with the sound out of step. A `bitrate` in the options forces encoding.

Not tested: real Urdu, Hindi or Arabic speech; language guess from a caption; translated captions; a real phone,
iPhone, real WhatsApp, more than one real TikTok file; HDR, slow 3G, screen reader by ear;
PageSpeed on the live address (quota was used up).

# Stage 2, backup (LIVE since 2 Jan 2027, V=56, tag v56, 46ac8832)

Tests, 2 Jan 2027: 55 in all (`test_sources` 13 new).

| Point | State | Proof |
|---|---|---|
| 1 `sources.js`, empty second source, switched off | done | `test_sources.py` |
| 2 limit 8 s, one retry, rest 3 minutes, one test request | done | dead service: message under 12.5 s, ten links under 15 s, 2 requests in all. The retry starts after 3.5 s of silence, else 12 s cannot be met. The visitor's own press may ask during the rest |
| 3 next steps | partly | TikTok player, "save it in the TikTok app", links kept, "Try all again" when it is back; "open it in Studio" waits for stage 4 |
| 4 `sources.json` | done | wrong, empty or foreign entries mean TikWM alone; only names known in `sources.js` work |
| Live look at V=56 | done | home, `/ur/`, `/apps/`, `/credits.html` without errors, a real video found and saved |
| 5 watch every 30 minutes | partly | `watch.py` asked the real service once: up. `watch.yml` runs only from `main` and needs the variable WATCH_LINK, a public video of ours (owner) |
| 6 second source only with the owner's yes | kept | `off` in the code, sources.json cannot turn it on |
| 7 failing ads, statistics, models never stop a tool | done | all tests but the speech ones run with every other host cut off |
| 8 `BACKUP-HOSTING.md` | done | way back tried in a separate copy: 0 files differ from v55. The Cloudflare steps are not tried |

Not tested: a real failure of TikWM, slow mobile networks where 8 s may be short, the new sentences by native speakers.

# Stage 3, My TikTok (`/my-tiktok/`, LIVE since 2 Jan 2027, V=57, tag v57, 00a438e0)

GitHub run 53292926230: all 8 jobs green. Live look: home, `/ur/`, `/apps/`, My TikTok in English and Urdu without errors and without any other host; a real TikTok video found and saved.
Tests on this computer, 2 Jan 2027: all 98 passed (`test_mine` 38, pages 32, parts 8, sources 13, speech 7); two timed out once while another chat ran an emulator and passed when run again. `test_mine` uses invented files only. 10 languages: en, ur, roman-urdu, hi, ar, id, es, pt, ru, tr.

| Point | State | Proof |
|---|---|---|
| 1 who does not follow back, mutual, search, CSV, compare with an older file | done | old and new shape of TikTok's file, ZIP and JSON; the list for next time is a file in the visitor's hands, nothing stays in the browser (other pages of this site carry ad scripts, which could read its storage) |
| 2 library of likes and favourites: search, dates, CSV | done | the file holds links and dates only, and the page says so; no mass download |
| 3 own videos to the 100-link tool | done | 130 links in two lots, handed over after `#`, which is never sent; direct addresses are shown as links |
| 4 year picture | done | numbers only, hours are called an estimate; 1080x1920 PNG |
| 5 guide in drawn steps, calendar reminder | done | .ics checked by lines and length, not opened in a real calendar |
| Nothing leaves the page | done | policy `connect-src 'self'`, no ads, no counting, no HTML from strings (`trusted-types 'none'`); fetch and picture to another host are blocked in the test |
| Messages, comments, phone, e-mail, birthday, logins, searches, orders | never read | the file is walked as bytes; a test listens to every decode and JSON.parse and never hears the secret words |
| Hostile and wrong files | done | script in a name, formula in CSV, `javascript:` link, ZIP that hides 400 MB, broken, cut and wrong files, missing lists: each has its sentence, seen in English and Urdu; "Delete everything" says so and leaves no list |
| Size | done | 86 MB JSON (4 MB ZIP) with 400,000 watched videos, 60,000 likes and 120,000 messages: open in 2.2 s, longest pause 0.15 s (before: 2.4 s), 17 MB of memory afterwards; year picture 0.4 s. Chrome's "4x slower" gave 30 s, but there an empty loop was 15 times slower too, so that number says nothing about a phone |
| Light and dark button | done | did nothing in the first version; test |
| Look | done | 360 px light, dark, Urdu, and desktop |
| Search round | done | `NUMBERS.md`; `ru` title, heading and first sentence, `tr` first sentence; inner links from My TikTok to every tool in its language |

Where the shape of the file comes from: three guides of autumn 2026 (wrapped.vantezzen.io, unfollow-checker.com, pryv.ai) and a public example; they agree.
The watch of stage 2 stays without WATCH_LINK: TikWM reads other accounts' videos but refused 5 of 5 of ours on 2 Jan 2027, so it would raise false alarms.

Not tested: A REAL TikTok data file, a real phone, iPhone, TikTok's own menu names in each language, native speakers, a real calendar app.

# Stage 4, Studio (`/studio/`, V=58, branch `stage-4`)

Tests on this computer, real Chrome on Windows, 2 Jan 2027: `test_studio` 16 (every result read back with ffprobe).

| Point | State | Proof |
|---|---|---|
| Open by button, drop, paste | done | `test_open_shows_facts_and_unlocks_tools`, bad file gets a plain sentence |
| Phone Share menu (file share target) | NOT done | needs a service worker POST handler; left for stage 7 |
| 1 WhatsApp parts, 3 GIF/sticker/frame, subtitles panel, ringtone | done, same code as the tool pages (`status.js`, `gif.js`, `words.js`, `cutter.js` now lazy) | `test_split_for_status_and_gif_use_the_open_video`, `test_ringtone_and_speech_panels_open`. Speech itself is still tested in `test_speech` only |
| 2 Trim | done | length read back 2.5 to 3.6 s for a 3 s cut; Cancel calls Mediabunny `cancel()` |
| 4 Make smaller (fit under X MB) | done | 1 MB wanted, result <= 1.03 MB, one more try with 80% when it is over |
| 5 Sound by copy (M4A) | done | no video stream, AAC, >3 s. MP3 NOT done: `@mediabunny/mp3-encoder` is built on LAME (LGPL); owner must decide before it enters `vendor/` |
| 6 Shape 9:16, 1:1, 16:9 | done | 720x1280, 720x720, 1280x720 read back; "whole picture" or "fill the frame" |
| 7 Stylish text, 6 looks, Urdu/Arabic, emoji | done | PNG with transparent background; Urdu sample and emoji saved; fonts are the system's. The OFL Nastaliq/Naskh fonts wait for stage 5 point 6 |
| 8 Mute | done | no audio stream, picture still H.264 |
| Undo | done | `test_trim_then_undo` |
| "Edit in Studio" on a saved TikTok post | done | `test_a_saved_video_arrives_from_the_tool_page`; the video is handed over by IndexedDB and deleted on arrival |
| Other sites' links | done | pasted Instagram link says plainly that it is not fetched |
| Hide what the browser cannot do | done | shape and smaller need VideoEncoder; speech needs OfflineAudioContext; sound tools need a sound track |
| Languages | 10 (en, ur, ur-Latn, hi, ar, id, es, pt, ru, tr), read by no native speaker. Tool labels come from the 28-language tool words |
| Policy of the page | no ads, no counting, only Hugging Face hosts for the speech model | `CSP_STUDIO` in `build.py`; test: no request leaves the site |
| Also | `/apps/` Pause button now has its name from the first moment (axe flake) | |

Not tested: a real phone, iPhone (saving to Photos), a very long or 4K video, 200% zoom, screen reader, slow devices (shape and smaller encode every frame).
