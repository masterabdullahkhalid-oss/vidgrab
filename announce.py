"""Tells Bing and the other IndexNow search engines about the pages. Run after a push that changed page texts.

The key only proves the pages are ours. It is public by design: c760f9c85bb2d03f2b806ecb9cd1ba30.txt must be online first.
"""
import json
import re
import urllib.request
from pathlib import Path

KEY = 'c760f9c85bb2d03f2b806ecb9cd1ba30'
urls = re.findall('<loc>(.*?)</loc>', (Path(__file__).parent / 'sitemap.xml').read_text('utf-8'))
body = {'host': 'masterabdullahkhalid-oss.github.io', 'key': KEY, 'keyLocation': urls[0] + KEY + '.txt', 'urlList': urls}
req = urllib.request.Request('https://api.indexnow.org/indexnow', json.dumps(body).encode(), {'Content-Type': 'application/json; charset=utf-8'})
print(len(urls), 'pages sent, answer', urllib.request.urlopen(req, timeout=30).status)
