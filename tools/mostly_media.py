#!/usr/bin/env python3
"""Build docs/mostlymedia/index.html from Cody's Substack feed (Mostly Media).

Usage:
  python3 -I tools/mostly_media.py            fetch the live feed and write the page
  python3 -I tools/mostly_media.py FEED.xml   build from a saved feed (tests)

The page lists every post (date, title, subtitle) and links each one to Substack,
where reading and subscribing happen. No scripts, no third-party loads: the page
is plain HTML in the same paper, ink and sage as the site home page.
A GitHub Action (.github/workflows/mostly-media.yml) runs this daily and commits
only when the page changed.
"""
import html
import pathlib
import sys
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

FEED = "https://codystacks.substack.com/feed"
HOME = "https://codystacks.substack.com"
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "mostlymedia" / "index.html"


def load(arg):
    if arg:
        return pathlib.Path(arg).read_bytes()
    req = urllib.request.Request(FEED, headers={"User-Agent": "pantsonmyhead-site-build"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def posts(raw):
    chan = ET.fromstring(raw).find("channel")
    out = []
    for it in chan.findall("item"):
        link = (it.findtext("link") or "").strip()
        title = (it.findtext("title") or "").strip()
        if not link.startswith(HOME + "/p/") or not title:
            continue
        when = parsedate_to_datetime(it.findtext("pubDate"))
        out.append({
            "title": title,
            "sub": (it.findtext("description") or "").strip(),
            "link": link,
            "date": when,
        })
    out.sort(key=lambda p: p["date"], reverse=True)
    return (chan.findtext("description") or "").strip(), out


def page(desc, items):
    e = html.escape
    rows = []
    for p in items:
        d = p["date"]
        rows.append(
            '    <li>\n'
            f'      <a href="{e(p["link"])}">\n'
            f'        <time datetime="{d.date().isoformat()}">{d.strftime("%B")} {d.day}, {d.year}</time>\n'
            f'        <span class="name">{e(p["title"])}</span>\n'
            + (f'        <span class="what">{e(p["sub"])}</span>\n' if p["sub"] else "")
            + '      </a>\n'
            '    </li>'
        )
    return TEMPLATE.format(desc=e(desc[:1].upper() + desc[1:]), rows="\n".join(rows), home=HOME)


TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Mostly Media</title>
<!-- Built by tools/mostly_media.py from the Substack feed. Do not edit by hand. -->
<style>
  :root {{
    --paper: #f4f2ef; --line: #e1d9cc; --ink: #434343; --ink-soft: #666c68;
    --head: #2f4a3d; --accent: #3f6453;
    --serif: "Iowan Old Style", Charter, Georgia, "Times New Roman", serif;
    --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  }}
  @media (prefers-color-scheme: dark) {{
    :root {{ --paper: #25302b; --line: #42514a; --ink: #ece6db; --ink-soft: #b3bdb6; --head: #e1d9cc; --accent: #a9c4b6; }}
  }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; background: var(--paper); color: var(--ink); font: 17px/1.6 var(--sans); }}
  main {{ max-width: 640px; margin: 0 auto; padding: calc(env(safe-area-inset-top) + 48px) 24px calc(env(safe-area-inset-bottom) + 64px); }}
  .back {{ color: var(--ink-soft); text-decoration: none; }}
  .back:hover, .back:focus-visible {{ color: var(--accent); }}
  h1 {{ font: 600 44px/1.05 var(--serif); color: var(--head); margin: 24px 0 12px; }}
  .intro {{ color: var(--ink-soft); margin: 0 0 20px; }}
  .sub {{ display: inline-block; margin: 0 0 40px; padding: 10px 18px; border: 1px solid var(--accent); color: var(--accent); text-decoration: none; font-weight: 600; }}
  .sub:hover, .sub:focus-visible {{ background: var(--accent); color: var(--paper); }}
  ul {{ list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }}
  li {{ border-bottom: 1px solid var(--line); }}
  li a {{ display: block; padding: 22px 0; color: inherit; text-decoration: none; }}
  time {{ display: block; color: var(--ink-soft); font-size: 15px; }}
  .name {{ display: block; font: 600 26px/1.2 var(--serif); color: var(--head); margin: 2px 0 4px; }}
  .what {{ display: block; color: var(--ink-soft); }}
  li a:hover .name, li a:focus-visible .name {{ color: var(--accent); }}
  a:focus-visible {{ outline: 3px solid var(--accent); outline-offset: 4px; }}
</style>
</head>
<body>
<main>
  <a class="back" href="../">&larr; Pants On My Head</a>
  <h1>Mostly Media</h1>
  <p class="intro">{desc}. Posts open on Substack.</p>
  <a class="sub" href="{home}/subscribe">Subscribe on Substack</a>
  <ul>
{rows}
  </ul>
</main>
</body>
</html>
"""


def main():
    desc, items = posts(load(sys.argv[1] if len(sys.argv) > 1 else None))
    if not items:
        sys.exit("feed had no posts; page left as it was")
    new = page(desc, items)
    old = OUT.read_text() if OUT.exists() else ""
    if new == old:
        print(f"unchanged ({len(items)} posts)")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(new)
    print(f"wrote {OUT.relative_to(ROOT)} ({len(items)} posts)")


if __name__ == "__main__":
    main()
