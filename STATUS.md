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
