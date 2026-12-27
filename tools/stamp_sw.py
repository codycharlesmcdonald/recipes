"""Write the version of the site's own files into docs/wholefameats/sw.js (its VERSION line), and the sum of the page's
one inline script into its Content-Security-Policy (index.html), without which the browser would not run it.

    python3 -I -B tools/stamp_sw.py           # write it
    python3 -I -B tools/stamp_sw.py --check   # exit 1, saying so, when it is out of date

Run it after changing any file named in FILES in sw.js (the page, the styles, a script, an icon). The version is
the first 12 hex digits of a SHA-256 over those files in FILES order, the "./" entry left out (it is index.html):
for each, its name, a newline, its length in bytes, a newline, then its bytes. tests/tests.js works out the same
number in the browser and fails when the two differ, so a stale VERSION never ships, and sw.js works it out again
from what the server hands it, keeping a new version only when they agree. The recipes and the PDFs are not in
it: they are fetched fresh, not kept as part of a version.
"""
import base64
import hashlib
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, "..", "docs", "wholefameats")
SW = os.path.join(SITE, "sw.js")
VERSION_LINE = re.compile(r'^const VERSION = "([0-9a-f]*)";$', re.M)


def files(text):
    """The names in sw.js's FILES list, in order. The list may hold only double-quoted names: a comment or a name
    in other quotes would be read here differently from how the browser reads it, and the version would be wrong."""
    m = re.search(r"const FILES = \[(.*?)\];", text, re.S)
    if not m:
        raise SystemExit("sw.js has no FILES list")
    rest = re.sub(r'"[^"\\]+"|[\s,]', "", m.group(1))
    if rest:
        raise SystemExit("sw.js FILES may hold only double-quoted names, with no comments or other quotes; found: %s" % rest[:60])
    return re.findall(r'"([^"]+)"', m.group(1))


def version(site, names):
    h = hashlib.sha256()
    for name in names:
        if name == "./":
            continue
        with open(os.path.join(site, name), "rb") as f:
            body = f.read()
        h.update(name.encode("utf-8") + b"\n" + str(len(body)).encode("ascii") + b"\n" + body)
    return h.hexdigest()[:12]


INLINE = re.compile(r"<script>(.*?)</script>", re.S)
POLICY = re.compile(r"'sha256-[^']*'")


def policy(page):
    """index.html with the sum of its inline script in its policy. There is one such script, and one place for it."""
    scripts = INLINE.findall(page)
    if len(scripts) != 1 or len(POLICY.findall(page)) != 1:
        raise SystemExit("index.html should have one inline script and one 'sha256-...' in its policy")
    digest = base64.b64encode(hashlib.sha256(scripts[0].encode("utf-8")).digest()).decode("ascii")
    return POLICY.sub("'sha256-%s'" % digest, page)


def main(argv):
    page_file = os.path.join(SITE, "index.html")
    with open(page_file, encoding="utf-8", newline="") as f:
        page = f.read()
    if policy(page) != page:
        if "--check" in argv:
            print("index.html's policy does not name its inline script: run python3 -I -B tools/stamp_sw.py")
            return 1
        with open(page_file, "w", encoding="utf-8", newline="") as f:
            f.write(policy(page))
        print("index.html's policy names its inline script")
    with open(SW, encoding="utf-8") as f:
        text = f.read()
    m = VERSION_LINE.search(text)
    if not m:
        raise SystemExit("sw.js has no VERSION line")
    want = version(SITE, files(text))
    if "--check" in argv:
        if m.group(1) != want:
            print("sw.js VERSION is %s, the files make %s: run python3 -I -B tools/stamp_sw.py" % (m.group(1), want))
            return 1
        print("sw.js VERSION %s is up to date" % want)
        return 0
    if m.group(1) == want:
        print("sw.js VERSION %s was already up to date" % want)
        return 0
    with open(SW, "w", encoding="utf-8") as f:
        f.write(VERSION_LINE.sub('const VERSION = "%s";' % want, text, count=1))
    print("sw.js VERSION %s -> %s" % (m.group(1), want))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
