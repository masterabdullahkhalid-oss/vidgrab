# Status against the master prompt (branch stage-1, not live; live is V=54)

| Stage 1 | State | Proof |
|---|---|---|
| Speech: language, task, codes, run again, second reader, own library | done, except as noted | `python -m pytest tests` : 7 passed, 2 Jan 2027, real Chrome 159, real Whisper tiny, English speech |
| Test system | partly | `tests/conftest.py` (fake TikWM), `tests/test_speech.py`; no GitHub Actions, axe, budgets or other test videos yet |
| WhatsApp parts with Mediabunny | not started | |
| `wneedchrome` text | not started | source checked: developer.chrome.com/docs/ai/translator-api, Android from Chrome 161 on supported devices |
| Sitemap dates, `/apps/`, long titles | not started | |

Not tested in speech: real Urdu, Hindi or Arabic speech, the better reader (whisper-base), the guess from a caption,
translated captions, a real phone, iPhone, and how the new panel looks (360 px, desktop, dark, Urdu).
