"""Asks the download service for one of our own videos. Used by .github/workflows/watch.yml.

Three tries, two minutes apart. Prints "up", "down" or "refused". "refused" means the service does not talk to this
machine (HTTP 401 or 403), which says nothing about visitors, so it raises no alarm. `--once` asks a single time.
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

LINK = os.environ.get('WATCH_LINK', '').strip()


def ask():
    url = 'https://www.tikwm.com/api/?hd=1&url=' + urllib.parse.quote(LINK, safe='')
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'site-check'}), timeout=12) as r:
            d = json.load(r)
        return 'up' if d.get('code') == 0 and (d.get('data') or {}).get('play') else 'down'
    except urllib.error.HTTPError as e:
        return 'refused' if e.code in (401, 403) else 'down'
    except Exception:
        return 'down'


if __name__ == '__main__':
    if not LINK:
        print('refused')
        print('no WATCH_LINK set', file=sys.stderr)
        raise SystemExit
    for n in range(1 if '--once' in sys.argv else 3):
        if n:
            time.sleep(120)
        said = ask()
        if said != 'down':
            break
    print(said)
