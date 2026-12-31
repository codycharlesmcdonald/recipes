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
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

FEED = "https://codystacks.substack.com/feed"
HOME = "https://codystacks.substack.com"
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "mostlymedia" / "index.html"
HOME_PAGE = ROOT / "docs" / "index.html"
START, END = "<!-- mostly-media:start -->", "<!-- mostly-media:end -->"
LATEST = 3


def load(arg):
    if arg:
        return pathlib.Path(arg).read_bytes()
    # Substack sometimes answers a cloud runner with 403 (Dec 9 run). Try a few
    # times, with a plain feed-reader header set, before giving up.
    headers = {"User-Agent": "Mozilla/5.0 (compatible; pantsonmyhead-site-build; +https://pantsonmyhead.com)",
               "Accept": "application/rss+xml, application/xml;q=0.9, */*;q=0.8"}
    last = None
    for wait in (0, 20, 60, 120):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(FEED, headers=headers), timeout=30) as r:
                return r.read()
        except urllib.error.URLError as e:
            last = e
            print(f"feed fetch failed ({e}); retrying", file=sys.stderr)
    raise last


def posts(raw):
    chan = ET.fromstring(raw).find("channel")
    out = []
    for it in chan.findall("item"):
        link = (it.findtext("link") or "").strip()
        # Substack escapes some posts' words twice, so the feed hands over "We&#8217;ll" for "We’ll"
        title = html.unescape(it.findtext("title") or "").strip()
        if not link.startswith(HOME + "/p/") or not title:
            continue
        when = parsedate_to_datetime(it.findtext("pubDate"))
        enc = it.find("enclosure")
        img = enc.get("url", "") if enc is not None else ""
        out.append({
            "img": img if img.startswith("https://substackcdn.com/") else "",
            "title": title,
            "sub": html.unescape(it.findtext("description") or "").strip(),
            "link": link,
            "date": when,
        })
    out.sort(key=lambda p: p["date"], reverse=True)
    return html.unescape(chan.findtext("description") or "").strip(), out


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


def home_block(items):
    """The Mostly Media section of the site home page: the newest posts and Substack's own subscribe box."""
    e = html.escape
    rows = []
    for p in items[:LATEST]:
        d = p["date"]
        img = (f'        <img src="{e(p["img"])}" alt="" loading="lazy" referrerpolicy="no-referrer">\n' if p["img"] else "")
        rows.append(
            '      <li>\n'
            f'        <a href="{e(p["link"])}"{"" if img else ' class="no-pic"'}>\n'
            + img
            + '        <span class="post">\n'
            f'          <time datetime="{d.date().isoformat()}">{d.strftime("%B")} {d.day}, {d.year}</time>\n'
            f'          <span class="post-title">{e(p["title"])}</span>\n'
            + (f'          <span class="post-sub">{e(p["sub"])}</span>\n' if p["sub"] else "")
            + '        </span>\n'
            '        </a>\n'
            '      </li>'
        )
    return (
        START + "\n"
        '  <section class="mm" aria-labelledby="mm-head">\n'
        '    <h2 id="mm-head"><a href="mostlymedia/">Mostly Media</a></h2>\n'
        '    <p class="mm-intro">The latest from my Substack. Posts open on Substack.</p>\n'
        '    <ul class="mm-posts">\n' + "\n".join(rows) + "\n    </ul>\n"
        '    <p class="mm-all"><a href="mostlymedia/">All posts &rarr;</a></p>\n'
        f'    <iframe class="mm-sub" src="{HOME}/embed" title="Subscribe to Mostly Media on Substack" loading="lazy"></iframe>\n'
        "  </section>\n  " + END
    )


def write(path, new, what):
    old = path.read_text() if path.exists() else ""
    if new == old:
        print(f"unchanged {what}")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(new)
    print(f"wrote {path.relative_to(ROOT)} ({what})")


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
    try:
        raw = load(sys.argv[1] if len(sys.argv) > 1 else None)
    except urllib.error.URLError as e:
        # Substack has been refusing GitHub's runners since Dec 9. Leave the pages
        # as they are and pass, so a blocked fetch is a warning, not a failure email.
        print(f"::warning::Substack feed not reachable ({e}); pages left as they were")
        return
    desc, items = posts(raw)
    if not items:
        sys.exit("feed had no posts; pages left as they were")
    write(OUT, page(desc, items), f"{len(items)} posts")
    home = HOME_PAGE.read_text()
    a, b = home.find(START), home.find(END)
    if a < 0 or b < a:
        sys.exit("home page has no mostly-media markers; left as it was")
    write(HOME_PAGE, home[:a] + home_block(items) + home[b + len(END):], f"latest {LATEST} on the home page")


if __name__ == "__main__":
    main()
